"use client"
import { useState, useEffect } from "react"
import { supabase } from "../../lib/supabase/client"
import { useDebounced } from "../../hooks/useDebounced"


const QuotationDetails = ({
  quotationData,
  handleInputChange,
  isRevising,
  selectedQuotation,
  handleQuotationSelect,
  isLoadingQuotation,
  preparedByOptions,
  stateOptions,
  dropdownData,
}) => {
  const [localSearch, setLocalSearch] = useState(selectedQuotation || "")

  useEffect(() => {
    setLocalSearch(selectedQuotation || "")
  }, [selectedQuotation])

  // Look quotations up in the DB as the user types (table is far past the 1000-row API cap).
  const [options, setOptions] = useState([])
  const term = useDebounced(localSearch.trim(), 300)
  useEffect(() => {
    if (!isRevising) return
    let stale = false
    supabase
      .from("sss_make_quotation")
      .select("quotation_no")
      .ilike("quotation_no", `%${term.replace(/[%_]/g, "")}%`)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (error) console.error("Error searching quotations:", error)
        if (!stale) setOptions((data || []).map((r) => r.quotation_no))
      })
    return () => { stale = true }
  }, [isRevising, term])

  const handleSearchChange = (e) => {
    const val = e.target.value
    setLocalSearch(val)
    if (options.includes(val)) {
      handleQuotationSelect(val)
    } else if (val === "") {
      handleQuotationSelect("")
    }
  }

  const handleStateChange = (e) => {
    const selectedState = e.target.value
    handleInputChange("consignorState", selectedState)

    // Bank details are a single company-wide row (fetched once, independent
    // of state — see quotation-form.jsx's fetchBankDetails), so state
    // selection only fills the consignor's own address/GSTIN/MSME details.
    if (selectedState && dropdownData.states && dropdownData.states[selectedState]) {
      const stateDetails = dropdownData.states[selectedState]

      if (stateDetails.consignerAddress) {
        handleInputChange("consignorAddress", stateDetails.consignerAddress)
      }

      if (stateDetails.stateCode) {
        handleInputChange("consignorStateCode", stateDetails.stateCode)
      }

      if (stateDetails.gstin) {
        handleInputChange("consignorGSTIN", stateDetails.gstin)
      }

      if (stateDetails.msmeNumber) {
        handleInputChange("msmeNumber", stateDetails.msmeNumber)
      }
    } else {
      handleInputChange("consignorAddress", "")
      handleInputChange("consignorStateCode", "")
      handleInputChange("consignorGSTIN", "")
      handleInputChange("msmeNumber", "")
    }
  }

  return (
    <>
      <h3 className="text-lg font-medium mb-4">Quotation Details</h3>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium">Quotation No.</label>
            {isRevising ? (
              <div className="flex items-center">
                <input
                  type="text"
                  list="quotationList"
                  value={localSearch}
                  onChange={handleSearchChange}
                  placeholder="Search and Select Quotation"
                  className="w-full p-2 border border-gray-300 rounded-md"
                />
                <datalist id="quotationList">
                  {options.map((quotation) => (
                    <option key={quotation} value={quotation} />
                  ))}
                </datalist>
                {isLoadingQuotation && (
                  <div className="ml-2">
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
              </div>
            ) : (
              <input
                type="text"
                value={quotationData.quotationNo}
                readOnly
                className="w-full p-2 border border-gray-300 rounded-md bg-gray-50"
              />
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium">Date</label>
            <input
              type="date"
              value={quotationData.date.split("/").reverse().join("-")}
              onChange={(e) => {
                const dateValue = e.target.value
                if (dateValue) {
                  const [year, month, day] = dateValue.split("-")
                  handleInputChange("date", `${day}/${month}/${year}`)
                }
              }}
              className="w-full p-2 border border-gray-300 rounded-md"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium">Prepared By</label>
          <input
            type="text"
            list="preparedByList"
            value={quotationData.preparedBy}
            onChange={(e) => handleInputChange("preparedBy", e.target.value)}
            className="w-full p-2 border border-gray-300 rounded-md"
            placeholder="Enter or select the name of the person preparing this quotation"
            required
          />
          <datalist id="preparedByList">
            {preparedByOptions.map((name, idx) => (
              <option key={idx} value={name} />
            ))}
          </datalist>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium">State</label>
          <select
            value={quotationData.consignorState}
            onChange={handleStateChange}
            className="w-full p-2 border border-gray-300 rounded-md"
          >
            {stateOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>
    </>
  )
}

export default QuotationDetails
