export interface Isp {
  /** Used in the address, for example #/isp/bt. */
  id: string;
  name: string;
  asn: number;
  /** One plain-English line about who the network belongs to. */
  about: string;
}

// Each number was checked against RIPEstat as-overview on 14 December 2026. The holder names RIPEstat returned were
// "BT-UK-AS British Telecommunications Limited", "NTL Virgin Media Limited", "BSKYB-BROADBAND-AS Sky UK Limited" and
// "Vodafone Limited". The app always shows the holder name that RIPEstat returns, not these labels.
export const ISPS: readonly Isp[] = [
  { id: "bt", name: "BT", asn: 2856, about: "BT's main UK network." },
  { id: "virgin-media", name: "Virgin Media", asn: 5089, about: "Virgin Media's UK cable and fibre network, originally built by NTL." },
  { id: "sky", name: "Sky", asn: 5607, about: "Sky's UK broadband network." },
  { id: "vodafone", name: "Vodafone UK", asn: 5378, about: "Vodafone's UK network." },
];

export const ispById = (id: string) => ISPS.find((isp) => isp.id === id);
export const ispByAsn = (asn: number) => ISPS.find((isp) => isp.asn === asn);
