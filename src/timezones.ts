/**
 * The names of the IANA database that are another name of a timezone, and the
 * ones they are a name of. JavaScript answers only the name it prefers, which
 * is not the same in every engine, and knows names that are of no database:
 * `BST` is Bangladesh there, `IST` India, and Ruby and Python know neither.
 *
 * So a name is taken when the engine prefers it, or when it is in this list. A
 * name the database gains later is refused until it is added here, and a
 * timezone has always another name.
 */
export const OTHER_NAMES: readonly string[] = `
  Africa/Asmara Africa/Asmera Africa/Bamako Africa/Cairo Africa/Timbuktu Africa/Tripoli America/Adak
  America/Anchorage America/Argentina/Buenos_Aires America/Argentina/Catamarca America/Argentina/ComodRivadavia
  America/Argentina/Cordoba America/Argentina/Jujuy America/Argentina/Mendoza America/Atikokan America/Atka
  America/Buenos_Aires America/Catamarca America/Chicago America/Coral_Harbour America/Cordoba America/Denver
  America/Detroit America/Edmonton America/Ensenada America/Fort_Wayne America/Godthab America/Halifax
  America/Havana America/Indiana/Indianapolis America/Indiana/Knox America/Indianapolis America/Iqaluit
  America/Jamaica America/Jujuy America/Kentucky/Louisville America/Knox_IN America/Los_Angeles
  America/Louisville America/Manaus America/Mazatlan America/Mendoza America/Mexico_City America/Montreal
  America/New_York America/Nipigon America/Noronha America/Nuuk America/Panama America/Pangnirtung
  America/Phoenix America/Porto_Acre America/Rainy_River America/Regina America/Rio_Branco America/Rosario
  America/Santa_Isabel America/Santiago America/Sao_Paulo America/Shiprock America/St_Johns America/St_Thomas
  America/Thunder_Bay America/Tijuana America/Toronto America/Vancouver America/Virgin America/Whitehorse
  America/Winnipeg America/Yellowknife Antarctica/McMurdo Antarctica/South_Pole Arctic/Longyearbyen
  Asia/Ashgabat Asia/Ashkhabad Asia/Calcutta Asia/Choibalsan Asia/Chongqing Asia/Chungking Asia/Dacca Asia/Dhaka
  Asia/Harbin Asia/Ho_Chi_Minh Asia/Hong_Kong Asia/Istanbul Asia/Jerusalem Asia/Kashgar Asia/Kathmandu
  Asia/Katmandu Asia/Kolkata Asia/Macao Asia/Macau Asia/Makassar Asia/Nicosia Asia/Rangoon Asia/Saigon
  Asia/Seoul Asia/Shanghai Asia/Singapore Asia/Taipei Asia/Tehran Asia/Tel_Aviv Asia/Thimbu Asia/Thimphu
  Asia/Tokyo Asia/Ujung_Pandang Asia/Ulaanbaatar Asia/Ulan_Bator Asia/Urumqi Asia/Yangon Atlantic/Faeroe
  Atlantic/Faroe Atlantic/Jan_Mayen Atlantic/Reykjavik Australia/ACT Australia/Adelaide Australia/Brisbane
  Australia/Broken_Hill Australia/Canberra Australia/Currie Australia/Darwin Australia/Hobart Australia/LHI
  Australia/Lord_Howe Australia/Melbourne Australia/NSW Australia/North Australia/Perth Australia/Queensland
  Australia/South Australia/Sydney Australia/Tasmania Australia/Victoria Australia/West Australia/Yancowinna
  Brazil/Acre Brazil/DeNoronha Brazil/East Brazil/West CET Canada/Atlantic Canada/Central Canada/Eastern
  Canada/Mountain Canada/Newfoundland Canada/Pacific Canada/Saskatchewan Canada/Yukon Chile/Continental
  Chile/EasterIsland Cuba EET EST Egypt Eire Etc/GMT Etc/GMT+0 Etc/GMT-0 Etc/GMT0 Etc/Greenwich Etc/UCT Etc/UTC
  Etc/Universal Etc/Zulu Europe/Athens Europe/Belfast Europe/Brussels Europe/Chisinau Europe/Dublin
  Europe/Istanbul Europe/Kiev Europe/Kyiv Europe/Lisbon Europe/London Europe/Moscow Europe/Nicosia
  Europe/Tiraspol Europe/Uzhgorod Europe/Warsaw Europe/Zaporozhye GB GB-Eire GMT GMT+0 GMT-0 GMT0 Greenwich HST
  Hongkong Iceland Iran Israel Jamaica Japan Kwajalein Libya MET MST Mexico/BajaNorte Mexico/BajaSur
  Mexico/General NZ NZ-CHAT Navajo PRC Pacific/Auckland Pacific/Chatham Pacific/Chuuk Pacific/Easter
  Pacific/Enderbury Pacific/Honolulu Pacific/Johnston Pacific/Kanton Pacific/Kwajalein Pacific/Pago_Pago
  Pacific/Pohnpei Pacific/Ponape Pacific/Samoa Pacific/Truk Pacific/Yap Poland Portugal ROC ROK Singapore Turkey
  UCT US/Alaska US/Aleutian US/Arizona US/Central US/East-Indiana US/Eastern US/Hawaii US/Indiana-Starke
  US/Michigan US/Mountain US/Pacific US/Samoa UTC Universal W-SU WET Zulu
`.trim().split(/\s+/);
