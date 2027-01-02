"use client";

import { useState } from "react";

// Item-wise GST (same as Lead-To-Order): every item carries its own GST% ("18" or "9+9"). Within a state it
// is split half CGST / half SGST, across states it is all IGST. Items with 0% GST add no tax.
const roundToTwo = (value) => Number(Number(value || 0).toFixed(2));

const getRatesForCalculation = (gstValue) => {
  const parts = [...String(gstValue ?? "").matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => Number.parseFloat(m[1]));
  if (parts.length === 0) return [];
  return parts.every((v) => v === parts[0]) ? [parts.reduce((sum, v) => sum + v, 0)] : parts;
};

export const checkStateAndCalculateGST = (
  consignorState,
  consigneeState,
  consignorStateCode = "",
  consigneeStateCode = ""
) => {
  const code1 = String(consignorStateCode || "").trim();
  const code2 = String(consigneeStateCode || "").trim();
  if (code1 && code2) return code1 !== code2;
  return !(
    consignorState &&
    consigneeState &&
    consignorState.replace(/\s+/g, "").toLowerCase() === consigneeState.replace(/\s+/g, "").toLowerCase()
  );
};

// Subtotal / tax breakdowns / grand total from the items. item.amount is already net of Disc % and Flat Disc.
export const recalculateTotals = (items, isIGST, specialDiscount = 0) => {
  const subtotal = roundToTwo(items.reduce((sum, item) => sum + Number(item.amount || 0), 0));
  const totalFlatDiscount = items.reduce((sum, item) => sum + Number(item.flatDiscount || 0), 0);
  const cgstBreakdown = {};
  const sgstBreakdown = {};
  const igstBreakdown = {};

  items.forEach((item) => {
    const amount = Number(item.amount || 0);
    if (amount <= 0) return;
    getRatesForCalculation(item.gst).forEach((rate) => {
      if (rate <= 0) return;
      if (isIGST) {
        igstBreakdown[rate] = (igstBreakdown[rate] || 0) + roundToTwo((amount * rate) / 100);
      } else {
        const half = roundToTwo((amount * (rate / 2)) / 100);
        cgstBreakdown[rate / 2] = (cgstBreakdown[rate / 2] || 0) + half;
        sgstBreakdown[rate / 2] = (sgstBreakdown[rate / 2] || 0) + half;
      }
    });
  });

  const sumValues = (obj) => roundToTwo(Object.values(obj).reduce((acc, v) => acc + v, 0));
  const sumKeys = (obj) => roundToTwo(Object.keys(obj).reduce((acc, k) => acc + Number.parseFloat(k), 0));
  const cgstAmount = sumValues(cgstBreakdown);
  const sgstAmount = sumValues(sgstBreakdown);
  const igstAmount = sumValues(igstBreakdown);

  return {
    subtotal,
    totalFlatDiscount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    cgstRate: sumKeys(cgstBreakdown),
    sgstRate: sumKeys(sgstBreakdown),
    igstRate: sumKeys(igstBreakdown),
    cgstBreakdown,
    sgstBreakdown,
    igstBreakdown,
    total: Math.max(0, roundToTwo(subtotal + cgstAmount + sgstAmount + igstAmount - Number(specialDiscount || 0))),
  };
};

export const useQuotationData = (initialSpecialDiscount = 0) => {
  const [specialDiscount, setSpecialDiscount] = useState(
    initialSpecialDiscount
  );
  const [hiddenFields, setHiddenFields] = useState({
    validity: false,
    paymentTerms: false,
    delivery: false,
    freight: false,
    insurance: false,
    taxes: false,
  });

  const [quotationData, setQuotationData] = useState({
    quotationNo: "OT-...",
    date: new Date().toLocaleDateString("en-GB"),
    consignorState: "",
    consignorName: "",
    consignorAddress: "",
    consignorMobile: "",
    consignorPhone: "0771-4900515",
    consignorGSTIN: "",
    consignorStateCode: "",
    companyName: "",
    consigneeName: "",
    consigneeAddress: "",
    consigneeState: "",
    consigneeContactName: "",
    consigneeContactNo: "",
    consigneeGSTIN: "",
    consigneeStateCode: "",
    msmeNumber: "",
    // Set when built via "Lead No." selection — links this quotation to the
    // ticket it was built for (make_quotation.ticket_uuid, nullable).
    linkedTicketUuid: "",
    items: [
      {
        id: 1,
        code: "",
        name: "",
        description: "",
        gst: 18,
        qty: 1,
        units: "Nos",
        rate: 0,
        discount: 0,
        flatDiscount: 0,
        amount: 0,
      },
    ],
    subtotal: 0,
    totalFlatDiscount: 0,
    cgstRate: 9,
    sgstRate: 9,
    igstRate: 18,
    isIGST: false,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 0,
    total: 0,
    // Matches Lead-To-Order-Supabase-New's own use-quotation-data.jsx defaults,
    // so this "unconditional" section behaves identically out of the box.
    validity:
      "The above quoted prices are valid up to 10 days from date of offer.",

    paymentTerms:
      "100% advance payment in the mode of NEFT, RTGS & DD.Payment only accepted in company's account - DIVINE EMPIRE INDIA PVT LTD.",

    scopOfWork:
      "Includes repair/installation/service as specified in quotation. Any additional work will be chargeable separately.",

    visitTravel:
      "TA/DA will be applicable as specified in the quotation.Any stay or accommodation expenses, if required, will be charged separately as per actuals.",

    siteReadness:
      "Kindly ensure the site is accessible, power is available, and all required areas are ready before the arrival of our service team.",

    ObservationAndFixing:
      "Additional charges may apply for any consumables, spares, or parts replaced during the service.",

    Safety_Compliance:
      "Client must ensure adherence to all safety guidelines at the site. Our team may decline to work in unsafe environments",

    GST_Taxes:
      "All rates are exclusive of GST. Applicable taxes will be charged extra as per government norms",

    Parts_Availability:
      "Service timelines depend on the availability of required parts. If a part is unavailable, the company will inform the client with an updated timeline.",

    Delays_Rescheduling:
      "Service visits may be rescheduled due to unavoidable circumstances (weather, travel issues, emergencies).Clients must inform at least 24 hours in advance for rescheduling; otherwise, visit charges may still apply.",

    accountNo: "",
    bankName: "",
    bankAddress: "",
    ifscCode: "",
    email: "",
    website: "",
    pan: "",
    notes: [""],
    preparedBy: "",
    specialOffers: [""],
  });

  const handleInputChange = (field, value) => {
    setQuotationData((prev) => {
      const newData = { ...prev, [field]: value };
      if (
        field === "items" ||
        field === "consignorState" ||
        field === "consigneeState" ||
        field === "consignorStateCode" ||
        field === "consigneeStateCode"
      ) {
        const items = field === "items" ? value : prev.items;
        const isIGST = checkStateAndCalculateGST(
          newData.consignorState,
          newData.consigneeState,
          newData.consignorStateCode,
          newData.consigneeStateCode
        );
        Object.assign(newData, { isIGST, ...recalculateTotals(items, isIGST, specialDiscount) });
      }
      return newData;
    });
  };

  // Handle item changes
  const handleItemChange = (id, field, value) => {
    setQuotationData((prev) => {
      const newItems = prev.items.map((item) => {
        if (item.id !== id) return item;
        const updatedItem = { ...item, [field]: value };
        if (["qty", "rate", "discount", "flatDiscount"].includes(field)) {
          const discountedAmount =
            Number(updatedItem.qty) * Number(updatedItem.rate) * (1 - Number(updatedItem.discount) / 100);
          updatedItem.amount = Math.max(0, roundToTwo(discountedAmount - Number(updatedItem.flatDiscount)));
        }
        return updatedItem;
      });
      const isIGST = checkStateAndCalculateGST(
        prev.consignorState,
        prev.consigneeState,
        prev.consignorStateCode,
        prev.consigneeStateCode
      );
      return { ...prev, items: newItems, isIGST, ...recalculateTotals(newItems, isIGST, specialDiscount) };
    });
  };

  const handleSpecialDiscountChange = (value) => {
    const discount = Number(value) || 0;
    setSpecialDiscount(discount);
    setQuotationData((prev) => ({ ...prev, ...recalculateTotals(prev.items, prev.isIGST, discount) }));
  };

  const toggleFieldVisibility = (field) => {
    setHiddenFields((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  const handleNoteChange = (index, value) => {
    setQuotationData((prev) => {
      const newNotes = [...prev.notes];
      newNotes[index] = value;
      return {
        ...prev,
        notes: newNotes,
      };
    });
  };

  const addNote = () => {
    setQuotationData((prev) => ({
      ...prev,
      notes: [...prev.notes, ""],
    }));
  };

  const removeNote = (index) => {
    setQuotationData((prev) => {
      const newNotes = [...prev.notes];
      newNotes.splice(index, 1);
      return {
        ...prev,
        notes: newNotes,
      };
    });
  };

  const handleAddItem = () => {
    const newId =
      Math.max(0, ...quotationData.items.map((item) => item.id)) + 1;
    setQuotationData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: newId,
          code: "",
          name: "",
          gst: 18,
          qty: 1,
          units: "Nos",
          rate: 0,
          discount: 0,
          flatDiscount: 0,
          amount: 0,
        },
      ],
    }));
  };

  const addSpecialOffer = () => {
    setQuotationData((prev) => ({
      ...prev,
      specialOffers: [...(prev.specialOffers || [""]), ""],
    }));
  };

  const removeSpecialOffer = (index) => {
    setQuotationData((prev) => {
      const newSpecialOffers = [...(prev.specialOffers || [])];
      newSpecialOffers.splice(index, 1);
      return {
        ...prev,
        specialOffers: newSpecialOffers.length > 0 ? newSpecialOffers : [""],
      };
    });
  };

  const handleSpecialOfferChange = (index, value) => {
    setQuotationData((prev) => {
      const newSpecialOffers = [...(prev.specialOffers || [])];

      while (newSpecialOffers.length <= index) {
        newSpecialOffers.push("");
      }

      newSpecialOffers[index] = value;
      return {
        ...prev,
        specialOffers: newSpecialOffers,
      };
    });
  };

  return {
    quotationData,
    setQuotationData,
    handleInputChange,
    handleItemChange,
    handleSpecialDiscountChange,
    specialDiscount,
    setSpecialDiscount,
    handleAddItem,
    handleNoteChange,
    addNote,
    removeNote,
    hiddenFields,
    toggleFieldVisibility,
    addSpecialOffer,
    removeSpecialOffer,
    handleSpecialOfferChange,
  };
};
