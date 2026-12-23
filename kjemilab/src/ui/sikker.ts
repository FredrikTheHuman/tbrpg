/** Stoffnavnet i en setning. Hva navnet betyr, avgjøres ett sted: slaaOpp i src/chem/oppslag.ts. */
const MENGDE = /(?<![\p{L}\d])(?:ca\.?\s*)?(?:\d[\d\s]*(?:[.,/]\d+)?|en|ett|et|to|tre|fire|fem|noen|litt)\s*(?:mikroliter|milliliter|desiliter|centiliter|liter|milligram|kilogram|gram|mmol\/l|mol\/l|mol\/dm3|mmol|mol|molar|ml|dl|cl|µl|l|mg|kg|g|m|mm|cm|%|prosent|dråper?|dr|stk|stykker?|biter?|skjeer?|teskjeer?|spiseskjeer?|ts|ss|°\s*c|grader)(?![\p{L}])/giu;
const FYLL = /(?<![\p{L}-])(?:konsentrert|kons\.?|fortynnet|mettet|fast|smeltet|varmt?|kaldt?|kokende|vannfritt?|av|en|et|ei|med|og|noe|mer)(?![\p{L}])/giu;
/** Stoffnavnet i «50 mL 0,1 M saltsyre». */
export const stoffordet = (tekst: string) => tekst.replace(MENGDE, ' ').replace(FYLL, ' ').replace(/\s+/g, ' ').trim();
