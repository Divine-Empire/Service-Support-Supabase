import { useEffect, useState } from "react";
import { Trash2 as TrashIcon } from "lucide-react";
import { recalculateTotals } from "./use-quotation-data";
import { fetchUnits } from "../../lib/supabase/dropdown";

const DEFAULT_UNITS = ["Nos", "Pcs", "Kg", "Set"]; // used until the master loads / if it is empty

// One editable line item of the quotation items table.
export default function ItemRow({ item, index, hideCode, handleItemChange, productData, isLoading, hideProductName, hideDescription, hideGST, hideQty, hideUnits, hideRate, hideDisc, hideFlatDisc, hideAmount, quotationData, specialDiscount, setQuotationData }) {
  const [units, setUnits] = useState(DEFAULT_UNITS);
  useEffect(() => {
    fetchUnits().then((u) => u.length && setUnits(u)).catch((e) => console.error("Error fetching units:", e));
  }, []);
  // keep a unit the master no longer lists (e.g. from an older quotation) selectable
  const unitOptions = units.includes(item.units) || !item.units ? units : [...units, item.units];

  return (
    <tr>
      <td className="px-4 py-2">{index + 1}</td>

      {!hideCode && (
        <td className="px-4 py-2">
          <div className="relative">
            <input
              type="text"
              value={item.code}
              onChange={(e) => {
                handleItemChange(item.id, "code", e.target.value);
                if (productData[e.target.value]) {
                  const productInfo = productData[e.target.value];
                  handleItemChange(
                    item.id,
                    "name",
                    productInfo.name
                  );
                  handleItemChange(
                    item.id,
                    "description",
                    productInfo.description
                  );
                  handleItemChange(
                    item.id,
                    "rate",
                    productInfo.rate
                  );
                }
              }}
              list="global-code-list"
              className="w-24 p-1 border border-gray-300 rounded-md"
              disabled={isLoading}
            />
          </div>
        </td>
      )}

      {!hideProductName && (
        <td className="px-4 py-2">
          <div className="relative min-w-[200px]">
            <input
              type="text"
              value={item.name}
              onChange={(e) => {
                handleItemChange(item.id, "name", e.target.value);
                if (productData[e.target.value]) {
                  const productInfo = productData[e.target.value];
                  handleItemChange(
                    item.id,
                    "code",
                    productInfo.code
                  );
                  handleItemChange(
                    item.id,
                    "description",
                    productInfo.description
                  );
                  handleItemChange(
                    item.id,
                    "rate",
                    productInfo.rate
                  );
                }
              }}
              list="global-name-list"
              className="p-1 border border-gray-300 rounded-md"
              style={{
                width: `${Math.max(200, item.name.length * 8)}px`,
              }}
              placeholder="Enter item name"
              disabled={isLoading}
              required
            />
          </div>
        </td>
      )}

      {!hideDescription && (
        <td className="px-4 py-2">
          <div className="relative min-w-[200px]">
            <textarea
              value={item.description || ""}
              onChange={(e) =>
                handleItemChange(
                  item.id,
                  "description",
                  e.target.value
                )
              }
              className="p-1 border border-gray-300 rounded-md resize-none overflow-hidden"
              style={{
                width: `${Math.max(
                  200,
                  (item.description || "").length * 8
                )}px`,
                height: "auto",
                minHeight: "32px",
              }}
              placeholder="Enter description"
              disabled={isLoading}
              rows="1"
              onInput={(e) => {
                e.target.style.height = "auto";
                e.target.style.height =
                  e.target.scrollHeight + "px";
              }}
            />
          </div>
        </td>
      )}

      {!hideGST && (
        <td className="px-4 py-2">
          <select
            value={item.gst}
            onChange={(e) =>
              handleItemChange(
                item.id,
                "gst",
                Number.parseInt(e.target.value)
              )
            }
            className="w-20 p-1 border border-gray-300 rounded-md"
            disabled={isLoading}
          >
            <option value="0">0%</option>
            <option value="18">18%</option>
          </select>
        </td>
      )}

      {!hideQty && (
        <td className="px-4 py-2">
          <input
            type="number"
            min="0"
            step="any"
            value={item.qty}
            onKeyDown={(e) => ["-", "+", "e", "E"].includes(e.key) && e.preventDefault()}
            onChange={(e) => {
              // kept as typed (not parsed) so "1." and "1.0" survive while typing 1.05
              if (/^\d*\.?\d{0,3}$/.test(e.target.value)) handleItemChange(item.id, "qty", e.target.value);
            }}
            className="w-20 p-1 border border-gray-300 rounded-md"
            placeholder="0"
            required
            disabled={isLoading}
          />
        </td>
      )}

      {!hideUnits && (
        <td className="px-4 py-2">
          <select
            value={item.units}
            onChange={(e) =>
              handleItemChange(item.id, "units", e.target.value)
            }
            className="w-20 p-1 border border-gray-300 rounded-md"
            disabled={isLoading}
          >
            {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </td>
      )}

      {!hideRate && (
        <td className="px-4 py-2">
          <input
            type="number"
            min="0"
            step="any"
            value={item.rate}
            onKeyDown={(e) => e.key === "-" && e.preventDefault()}
            onChange={(e) =>
              handleItemChange(
                item.id,
                "rate",
                Math.max(0, Number.parseFloat(e.target.value) || 0)
              )
            }
            className="w-24 p-1 border border-gray-300 rounded-md"
            placeholder="0.00"
            disabled={isLoading}
            required
          />
        </td>
      )}

      {!hideDisc && (
        <td className="px-4 py-2">
          <input
            type="number"
            value={item.discount}
            onKeyDown={(e) => e.key === "-" && e.preventDefault()}
            onChange={(e) =>
              handleItemChange(
                item.id,
                "discount",
                Math.max(0, Number.parseFloat(e.target.value) || 0)
              )
            }
            className="w-20 p-1 border border-gray-300 rounded-md"
            placeholder="0%"
            min="0"
            max="100"
            disabled={isLoading}
          />
        </td>
      )}

      {!hideFlatDisc && (
        <td className="px-4 py-2">
          <input
            type="number"
            value={item.flatDiscount}
            onKeyDown={(e) => e.key === "-" && e.preventDefault()}
            onChange={(e) =>
              handleItemChange(
                item.id,
                "flatDiscount",
                Math.max(0, Number.parseFloat(e.target.value) || 0)
              )
            }
            className="w-24 p-1 border border-gray-300 rounded-md"
            placeholder="0.00"
            min="0"
            disabled={isLoading}
          />
        </td>
      )}

      {!hideAmount && (
        <td className="px-4 py-2">
          <input
            type="number"
            value={item.amount}
            className="w-24 p-1 border border-gray-300 rounded-md bg-gray-50"
            readOnly
          />
        </td>
      )}

      <td className="px-4 py-2">
        <button
          className="text-red-500 hover:text-red-700 p-1 rounded-md"
          onClick={() => {
            const newItems = quotationData.items.filter(
              (i) => i.id !== item.id
            );
            if (newItems.length === 0) return;

                        setQuotationData({
              ...quotationData,
              items: newItems,
              ...recalculateTotals(newItems, quotationData.isIGST, specialDiscount),
            });
          }}
          disabled={quotationData.items.length <= 1 || isLoading}
        >
          <TrashIcon className="h-4 w-4" />
        </button>
      </td>
    </tr>
  );
}
