import type { ImageSourcePropType } from "react-native";

// Bundled, cropped Wikimedia Commons photographs. Keep the source and license visible in Photo credits.
export const reciterPortraits: Partial<Record<string, { source: ImageSourcePropType; credit: string; url: string; license?: string; modified: boolean }>> = {
  "ar.alafasy": { source: require("../../assets/reciters/alafasy.jpg"), credit: "Di7ane · CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Mishary_in_Wikipedia_25_in_Kuwait_2.jpg", license: "https://creativecommons.org/licenses/by-sa/4.0/", modified: true },
  "ar.husary": { source: require("../../assets/reciters/husary.jpg"), credit: "Public domain · Egyptian identity card", url: "https://commons.wikimedia.org/wiki/File:%D8%A8%D8%B7%D8%A7%D9%82%D8%A9_%D8%B4%D8%AE%D8%B5%D9%8A%D8%A9_%D9%84%D9%85%D8%AD%D9%85%D9%88%D8%AF_%D8%AE%D9%84%D9%8A%D9%84_%D8%A7%D9%84%D8%AD%D8%B5%D8%B1%D9%8A_%28cropped%29.png", modified: true },
  "ar.minshawi": { source: require("../../assets/reciters/minshawi.jpg"), credit: "Public domain · Radio Magazine, 1954", url: "https://commons.wikimedia.org/wiki/File:Al-Minshawi_1954.jpg", modified: true },
  "ar.sudais": { source: require("../../assets/reciters/sudais.jpg"), credit: "Prime Minister’s Office, Government of India · GODL-India", url: "https://commons.wikimedia.org/wiki/File:Abdul-Rahman_Al-Sudais_%28Cropped%2C_2011%29.jpg", modified: true },
  "ar.shuraim": { source: require("../../assets/reciters/shuraim.jpg"), credit: "Vice President’s Secretariat, Government of India · GODL-India", url: "https://commons.wikimedia.org/wiki/File:The_IMAM_of_Holy_Mosque_in_Makka_Al_Mukarramah%2C_Saudi_Arabia%2C_Sheikh_Dr._Saud_Bin_Ibrahem_Al_Shuraim_meeting_the_Vice_President%2C_Shri_Mohd._Hamid_Ansari%2C_in_New_Delhi_on_March_03%2C_2012_%28cropped%29.jpg", modified: true },
  "ar.abdulbasit": { source: require("../../assets/reciters/abdulbasit.jpg"), credit: "Public domain · Egyptian Radio Magazine, 1955", url: "https://commons.wikimedia.org/wiki/File:Abdel_Basit_Abdel_Samad_1955.png", modified: true },
  "ar.hudhaify": { source: require("../../assets/reciters/hudhaify.jpg"), credit: "Km.jahiruddin md. Babur · CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Huthaify.jpg", license: "https://creativecommons.org/licenses/by-sa/4.0/", modified: true },
};
