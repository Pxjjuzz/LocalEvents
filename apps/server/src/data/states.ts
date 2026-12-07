export interface StateSeed {
  code: string;
  name: string;
  type: "state" | "union_territory";
  aliases: string[];
}

/** Canonical 28 states and 8 union territories, with common alternate spellings. */
export const STATES: StateSeed[] = [
  { code: "AP", name: "Andhra Pradesh", type: "state", aliases: ["Andhra", "AP"] },
  { code: "AR", name: "Arunachal Pradesh", type: "state", aliases: ["Arunachal"] },
  { code: "AS", name: "Assam", type: "state", aliases: [] },
  { code: "BR", name: "Bihar", type: "state", aliases: [] },
  { code: "CT", name: "Chhattisgarh", type: "state", aliases: ["Chattisgarh"] },
  { code: "GA", name: "Goa", type: "state", aliases: [] },
  { code: "GJ", name: "Gujarat", type: "state", aliases: [] },
  { code: "HR", name: "Haryana", type: "state", aliases: [] },
  { code: "HP", name: "Himachal Pradesh", type: "state", aliases: ["Himachal"] },
  { code: "JH", name: "Jharkhand", type: "state", aliases: [] },
  { code: "KA", name: "Karnataka", type: "state", aliases: ["Karnataka state"] },
  { code: "KL", name: "Kerala", type: "state", aliases: [] },
  { code: "MP", name: "Madhya Pradesh", type: "state", aliases: ["MP"] },
  { code: "MH", name: "Maharashtra", type: "state", aliases: [] },
  { code: "MN", name: "Manipur", type: "state", aliases: [] },
  { code: "ML", name: "Meghalaya", type: "state", aliases: [] },
  { code: "MZ", name: "Mizoram", type: "state", aliases: [] },
  { code: "NL", name: "Nagaland", type: "state", aliases: [] },
  { code: "OD", name: "Odisha", type: "state", aliases: ["Orissa"] },
  { code: "PB", name: "Punjab", type: "state", aliases: [] },
  { code: "RJ", name: "Rajasthan", type: "state", aliases: [] },
  { code: "SK", name: "Sikkim", type: "state", aliases: [] },
  { code: "TN", name: "Tamil Nadu", type: "state", aliases: ["Tamilnadu", "Tamil Nadu state"] },
  { code: "TG", name: "Telangana", type: "state", aliases: ["Telengana"] },
  { code: "TR", name: "Tripura", type: "state", aliases: [] },
  { code: "UP", name: "Uttar Pradesh", type: "state", aliases: ["UP"] },
  { code: "UK", name: "Uttarakhand", type: "state", aliases: ["Uttaranchal"] },
  { code: "WB", name: "West Bengal", type: "state", aliases: ["Bengal", "West Bengal state"] },
  { code: "AN", name: "Andaman and Nicobar Islands", type: "union_territory", aliases: ["Andaman", "Nicobar"] },
  { code: "CH", name: "Chandigarh", type: "union_territory", aliases: [] },
  { code: "DH", name: "Dadra and Nagar Haveli and Daman and Diu", type: "union_territory", aliases: ["Daman", "Diu", "Silvassa", "Dadra"] },
  { code: "DL", name: "Delhi", type: "union_territory", aliases: ["New Delhi", "NCT of Delhi"] },
  { code: "JK", name: "Jammu and Kashmir", type: "union_territory", aliases: ["J&K", "Jammu", "Kashmir"] },
  { code: "LA", name: "Ladakh", type: "union_territory", aliases: [] },
  { code: "LD", name: "Lakshadweep", type: "union_territory", aliases: ["Lakshadweep Islands"] },
  { code: "PY", name: "Puducherry", type: "union_territory", aliases: ["Pondicherry"] },
];
