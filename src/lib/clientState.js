import { supabase } from "./supabase/client";

// GST state/UT codes -> names (same names as LTO's gstStateCodes.js, which lto_state_code() in the DB mirrors).
export const GST_STATES = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand",
  "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura",
  "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha",
  "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu",
  "34": "Puducherry", "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};
export const STATE_NAMES = Object.values(GST_STATES);

const squash = (s) => String(s || "").replace(/\s+/g, "").toUpperCase();
export const stateCodeFromName = (name) => Object.keys(GST_STATES).find((c) => squash(GST_STATES[c]) === squash(name)) || "";
export const gstinStateCode = (gstin) => (/^\d{2}/.test(String(gstin || "").trim()) ? String(gstin).trim().slice(0, 2) : "");

// Consignee state / state code / billing address for a company, from lto_client_master (one RPC lookup).
// State falls back to the GSTIN's 2-digit prefix; the code is derived from the state name so the two always agree.
export const resolveClientDetails = async (company, gstin) => {
  const { data, error } = await supabase.rpc("lto_client_for_quotation", { p_company: company || "" });
  if (error) console.error("lto_client_for_quotation failed:", error);
  const m = data?.[0] || {};
  const gstCode = gstinStateCode(gstin) || gstinStateCode(m.gst_number);
  const state = m.state || GST_STATES[gstCode] || "";
  return { state, stateCode: stateCodeFromName(state) || m.state_code || gstCode, billingAddress: m.billing_address || "" };
};
