/* ==========================================================================
   GéoWatch — NOYAU
   Règles communes au site (navigateur) et à l'agent de collecte (GitHub Actions).
   Il n'existe qu'un seul exemplaire de ces règles : ce que l'agent compte est
   exactement ce que le site affiche.

   Contenu : pays et zones · thématiques · conflits suivis · matrice de pertinence
             · desks · analyse d'un article · reprises entre sources · alertes
             · passage de collecte (archive de 7 jours + statistiques quotidiennes)
   ========================================================================== */
(function (racine) {
  'use strict';

  const JOUR = 86400000, HEURE = 3600000;
  const DUREE_ARCHIVE = 7 * JOUR;      // l'archive publiée couvre 7 jours glissants
  const DUREE_STATS = 180;             // nombre de jours de statistiques conservés
  const DUREE_DETAIL = 35;             // jours pendant lesquels on garde le détail par source

  /* ---------- TEXTE ----------
     Tout est comparé sans accent, en minuscules et par MOTS ENTIERS. */
  const FUSIONS = [
    [/\bsoudan du sud\b|\bsouth sudan\w*|\bsud-soudan\w*/g, 'soudandusud'],
    [/\bcoree du nord\b|\bnorth korea\w*|\bnord-coreen\w*|\bdprk\b|\brpdc\b/g, 'coreedunord'],
    [/\bcoree du sud\b|\bsouth korea\w*|\bsud-coreen\w*/g, 'coreedusud'],
    [/\bguinee[- ]bissau\w*|\bguinea[- ]bissau\w*|\bbissau-guinee\w*/g, 'guineebissau'],
    [/\bguinee equatoriale\b|\bequatorial guinea\w*|\bequato-?guineen\w*/g, 'guineeequatoriale'],
    [/\bpapouasie[- ]nouvelle[- ]guinee\b|\bpapua new guinea\w*/g, 'papouasie'],
    [/\bgolfe de guinee\b|\bgulf of guinea\b/g, 'golfedeguinee'],
    [/\bafrique du sud\b|\bsouth africa\w*|\bsud-africain\w*/g, 'afriquedusud'],
    [/\bnouvelle[- ]zelande\b|\bnew zealand\w*/g, 'nouvellezelande'],
    [/\brepublique dominicaine\b|\bdominican republic\b/g, 'republiquedominicaine'],
    [/\bniger (?:state|delta)\b|\betat de niger\b|\bdelta du niger\b|\bfleuve niger\b|\bniger river\b/g, 'nigerdelta'],
    [/\bkata\w+[ -]hezbollah\b/g, 'kataebhezbollah'],
    [/\bnew delhi\b/g, 'newdelhi'], [/\bbenin city\b/g, 'benincity']
  ];
  function norm(s) {
    let t = String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/œ/g, 'oe').replace(/[’‘`´]/g, "'").replace(/[‐-―]/g, '-').replace(/[^a-z0-9'%-]+/g, ' ');
    for (const [re, par] of FUSIONS) t = t.replace(re, par);
    return ' ' + t.trim() + ' ';
  }
  const mots = liste => new RegExp("(?<![a-z0-9])(?:" + liste + ")(?![a-z0-9])", 'g');
  const compte = (t, re) => { re.lastIndex = 0; let n = 0; while (re.exec(t)) n++; return n; };
  const present = (t, re) => { re.lastIndex = 0; return re.test(t); };

  /* ---------- PAYS : code | nom | zone | latitude | longitude | formes reconnues ---------- */
  const PAYS_TABLE = `
BF|Burkina Faso|1|12.3|-1.6|burkina|burkinabe\\w*|burkinabais\\w*|ouagadougou|ouaga|bobo-dioulasso|koudougou|ouahigouya|fada n'gourma|tenkodogo|ibrahim traore|capitaine traore|captain traore|president traore
ML|Mali|1|15.5|-4|mali|malien\\w*|malian\\w*|bamako|tombouctou|timbuktu|kidal|gao|mopti|sevare|kati|menaka|goita|assimi
NE|Niger|1|17|8.5|niger|nigerien|nigerienne|nigeriens|nigeriennes|niamey|agadez|tillaberi|diffa|zinder|tiani
TD|Tchad|1|15|18.7|tchad|tchadien\\w*|chad|chadian\\w*|n'djamena|ndjamena|deby
SN|Sénégal|1|14.5|-14.7|senegal\\w*|dakar|bassirou diomaye|ousmane sonko
GN|Guinée|1|10.7|-10.8|guinee|guineen|guineenne|guineens|guineennes|conakry|doumbouya|simandou
CI|Côte d’Ivoire|1|7.6|-5.5|cote d'ivoire|ivoirien\\w*|ivory coast|ivorian\\w*|abidjan|yamoussoukro|ouattara
BJ|Bénin|1|9.4|2.3|benin|beninois\\w*|beninese|cotonou|porto-novo|parakou|wadagni|patrice talon
TG|Togo|1|8.6|1|togo|togolais\\w*|togolese|lome|gnassingbe
MR|Mauritanie|1|20.3|-10.3|mauritanie\\w*|mauritania\\w*|nouakchott|ghazouani
GW|Guinée-Bissau|1|12|-15|guineebissau
CV|Cap-Vert|1|15.1|-23.6|cap-vert|cabo verde|cape verde\\w*
NG|Nigeria|2|9.3|8|nigeria|nigerian|nigerians|nigeriane\\w*|nigerians|abuja|lagos|kano|borno|maiduguri|tinubu|boko haram|iswap
GH|Ghana|2|7.9|-1|ghana|ghaneen\\w*|ghanaian\\w*|accra|kumasi|mahama
SL|Sierra Leone|2|8.5|-11.8|sierra leone\\w*|freetown
LR|Liberia|2|6.4|-9.4|liberia\\w*|monrovia
GM|Gambie|2|13.4|-15.4|gambie\\w*|gambia\\w*|banjul
CM|Cameroun|3|5.7|12.7|cameroun\\w*|cameroon\\w*|yaounde|douala|paul biya
CF|Centrafrique|3|6.6|20.5|centrafri\\w*|rca|central african republic|bangui|touadera
GA|Gabon|3|-0.7|11.7|gabon|gabonais\\w*|gabonese|libreville|oligui
CG|Congo-Brazzaville|3|-0.8|15.4|brazzaville|congo-brazzaville|sassou\\w*|pointe-noire
GQ|Guinée équatoriale|3|1.6|10.4|guineeequatoriale|malabo|obiang
ST|Sao Tomé-et-Principe|3|0.2|6.6|sao tome\\w*
CD|RD Congo|4|-3|23.6|rdc|rd congo|drc|dr congo|congo|congolais\\w*|congolese|kinshasa|goma|bukavu|kivu|nord-kivu|sud-kivu|north kivu|south kivu|ituri|uvira|tshisekedi|m23|lubumbashi
RW|Rwanda|4|-2|29.9|rwanda\\w*|kigali|kagame
BI|Burundi|4|-3.4|29.9|burundi\\w*|bujumbura|gitega
UG|Ouganda|4|1.3|32.4|ouganda\\w*|uganda\\w*|kampala|museveni
TZ|Tanzanie|4|-6.3|34.8|tanzani\\w*|dodoma|dar es salaam|zanzibar
SD|Soudan|5|15.5|30.3|soudan|soudanais\\w*|sudan|sudanese|khartoum|darfour|darfur|el-?\\s?fasher|kordofan|burhan|hemedti|port-soudan|port sudan
SS|Soudan du Sud|5|7.3|30.2|soudandusud|juba|salva kiir|riek machar
ET|Éthiopie|5|9.1|40|ethiopi\\w*|addis-?\\s?abeba|addis ababa|tigray|tigre|abiy
ER|Érythrée|5|15.4|38.8|erythre\\w*|eritrea\\w*|asmara
DJ|Djibouti|5|11.7|42.6|djibouti\\w*
SO|Somalie|5|5|45.9|somali\\w*|mogadiscio|mogadishu|al-?\\s?shabaab|shebab\\w*|chabab\\w*|puntland
KE|Kenya|5|0.5|37.9|kenya\\w*|nairobi|william ruto|president ruto
ZA|Afrique du Sud|6|-29|25|afriquedusud|pretoria|johannesbourg|johannesburg|cape town|ramaphosa
AO|Angola|6|-12.3|17.5|angola\\w*|luanda|lourenco
ZM|Zambie|6|-13.5|27.8|zambie\\w*|zambia\\w*|lusaka
ZW|Zimbabwe|6|-19|29.8|zimbabw\\w*|harare|mnangagwa
MW|Malawi|6|-13.2|34.3|malawi\\w*|lilongwe
MZ|Mozambique|6|-17.3|35.5|mozambi\\w*|maputo|cabo delgado
NA|Namibie|6|-22.1|17.2|namibie\\w*|namibia\\w*|windhoek
BW|Botswana|6|-22.2|23.8|botswana\\w*|gaborone
MG|Madagascar|6|-19.4|46.7|madagascar|malgache\\w*|malagasy|antananarivo
LS|Lesotho|6|-29.6|28.2|lesotho
SZ|Eswatini|6|-26.6|31.5|eswatini
MU|Maurice|6|-20.3|57.6|ile maurice|mauritius|mauricien\\w*
KM|Comores|6|-11.9|43.9|comor\\w*|moroni
DZ|Algérie|7|28|2.6|algeri\\w*|alger|algiers|tebboune
MA|Maroc|7|31.9|-6.3|maroc|marocain\\w*|morocc\\w*|rabat|casablanca|sahara occidental|western sahara|sahraoui\\w*|mohammed vi
TN|Tunisie|7|34.1|9.6|tunisi\\w*|tunis|kais saied
LY|Libye|7|27|18|liby\\w*|tripoli|benghazi|haftar
EG|Égypte|7|26.5|29.9|egypt\\w*|le caire|cairo|sissi|al-sisi|el-sisi
IR|Iran|8|32.6|54.3|iran|iranien\\w*|iranian\\w*|teheran|tehran|khamenei|pezeshkian|araghchi|pasdaran|irgc|ormuz|hormuz
IL|Israël|8|31.4|35|israel|israelien\\w*|israeli|israelis|netanya[h]?ou|netanyahu|tel-?\\s?aviv|tsahal|idf|jerusalem
PS|Palestine|8|31.9|35.3|palestin\\w*|gaza|gazaoui\\w*|hamas|cisjordanie|west bank|rafah|ramallah|khan younis|khan younes
LB|Liban|8|33.9|35.9|liban|libanais\\w*|lebanon|lebanese|beyrouth|beirut|hezbollah
SY|Syrie|8|35|38.5|syri\\w*|damas|damascus|alep|aleppo|al-?charaa|al-?sharaa|assad
IQ|Irak|8|33|43.7|irak|irakien\\w*|iraq|iraqi|iraqis|bagdad|baghdad|kataebhezbollah
YE|Yémen|8|15.9|47.6|yemen\\w*|sanaa|houthi\\w*|aden|hodeida\\w*|hudaydah
SA|Arabie saoudite|8|24|45|arabie saoudite|saoudien\\w*|saudi|saudis|saudi arabia|riyad|riyadh|ben salmane|bin salman|djeddah|jeddah
AE|Émirats arabes unis|8|23.9|54.3|emirats|emirati\\w*|uae|abou dhabi|abu dhabi|dubai
QA|Qatar|8|25.3|51.2|qatar\\w*|doha
KW|Koweït|8|29.3|47.6|koweit\\w*|kuwait\\w*
BH|Bahreïn|8|26|50.5|bahrein\\w*|bahrain\\w*
OM|Oman|8|20.6|56.1|oman|omanais\\w*|omani|mascate|muscat
JO|Jordanie|8|31.2|36.8|jordanie|jordanien\\w*|jordanian\\w*|amman
TR|Turquie|8|39|35.2|turquie|turc|turque|turcs|turques|turkey|turkiye|turkish|ankara|istanbul|erdogan
FR|France|9|46.6|2.5|france|francais\\w*|french|paris|macron|elysee|quai d'orsay
DE|Allemagne|9|51.1|10.4|allemagne|allemand\\w*|germany|german|germans|berlin|friedrich merz
GB|Royaume-Uni|9|54|-2.5|royaume-uni|britannique\\w*|united kingdom|uk|britain|british|londres|london|starmer
BE|Belgique|9|50.6|4.6|belgique|belge\\w*|belgium|belgian\\w*
ES|Espagne|9|40.2|-3.6|espagne|espagnol\\w*|spain|spanish|madrid|pedro sanchez
IT|Italie|9|42.8|12.1|itali\\w*|italy|rome|meloni
PT|Portugal|9|39.6|-8.5|portug\\w*|lisbonne|lisbon
NL|Pays-Bas|9|52.1|5.3|pays-bas|neerlandais\\w*|netherlands|dutch|la haye|the hague
CH|Suisse|9|46.8|8.2|suisse\\w*|switzerland|swiss|geneve|geneva
AT|Autriche|9|47.6|14.1|autrich\\w*|austria|austrian\\w*
SE|Suède|9|62|15|suede|suedois\\w*|sweden|swedish|stockholm
NO|Norvège|9|61.5|9|norveg\\w*|norway|norwegian\\w*|oslo
FI|Finlande|9|63|26|finland\\w*|finnish|helsinki
DK|Danemark|9|56|9.5|danemark|danois\\w*|denmark|danish|copenhague|copenhagen|groenland\\w*|greenland\\w*
IE|Irlande|9|53.2|-8|irland\\w*|ireland|irish|dublin
PL|Pologne|9|52.1|19.4|pologne|polonais\\w*|poland|polish|varsovie|warsaw
CZ|Tchéquie|9|49.8|15.4|tcheque\\w*|czech\\w*|prague
SK|Slovaquie|9|48.7|19.6|slovaqu\\w*|slovak\\w*|bratislava
HU|Hongrie|9|47.2|19.4|hongri\\w*|hongrois\\w*|hungar\\w*|budapest
GR|Grèce|9|39.3|22.5|grece|grec|grecs|grecque\\w*|greece|greek|greeks|athenes|athens
RU|Russie|10|58|60|russie|russe|russes|russia|russian|russians|moscou|moscow|kremlin|poutine|putin|lavrov|wagner|africa corps
UA|Ukraine|10|48.8|31.5|ukrain\\w*|kiev|kyiv|zelensky\\w*|zelenskiy|donbas\\w*|donetsk|kharki\\w*|odessa|zaporij\\w*|zaporizh\\w*|crimee|crimea\\w*
BY|Biélorussie|10|53.6|28|bielorus\\w*|belarus\\w*|minsk|loukachenko|lukashenko
MD|Moldavie|10|47.2|28.5|moldav\\w*|moldov\\w*|transnistri\\w*|chisinau
RO|Roumanie|10|45.8|25|roumani\\w*|roumain\\w*|romania\\w*|bucarest|bucharest
BG|Bulgarie|10|42.7|25.2|bulgar\\w*
RS|Serbie|10|44.2|20.8|serb\\w*|belgrade|vucic
XK|Kosovo|10|42.6|20.9|kosov\\w*|pristina
BA|Bosnie|10|44.2|17.8|bosni\\w*|sarajevo
GE|Géorgie|10|42.2|43.5|georgie|georgian|georgians|tbilissi|tbilisi
AM|Arménie|10|40.3|44.9|armeni\\w*|erevan|yerevan|pashinyan|pachinian
AZ|Azerbaïdjan|10|40.3|47.7|azerba\\w*|bakou|baku|aliyev|aliev
KZ|Kazakhstan|11|48|67|kazakh\\w*|astana
UZ|Ouzbékistan|11|41.6|63.8|ouzbek\\w*|uzbek\\w*|tachkent|tashkent
KG|Kirghizistan|11|41.5|74.6|kirghi\\w*|kyrgyz\\w*|bichkek|bishkek
TJ|Tadjikistan|11|38.8|71|tadjik\\w*|tajik\\w*|dushanbe|douchanbe
TM|Turkménistan|11|39.1|59.4|turkmen\\w*
AF|Afghanistan|11|33.8|66|afghan\\w*|kaboul|kabul|taliban\\w*
IN|Inde|12|22.8|79.6|inde|indien|indienne|indiens|indiennes|india|indian|indians|newdelhi|delhi|modi|mumbai|cachemire|kashmir
PK|Pakistan|12|29.9|69.3|pakistan\\w*|islamabad|karachi|lahore|balochistan|baloutchistan
BD|Bangladesh|12|23.8|90.2|banglades\\w*|dhaka|dacca
LK|Sri Lanka|12|7.6|80.7|sri lanka\\w*|colombo
NP|Népal|12|28.2|83.9|nepal\\w*|katmandou|kathmandu
MM|Birmanie|13|21.2|96.5|birman\\w*|myanmar|burma|burmese|rohingya\\w*
TH|Thaïlande|13|15.1|101|thailand\\w*|thai|thais|bangkok
VN|Vietnam|13|16.6|106.3|vietnam\\w*|hanoi
KH|Cambodge|13|12.7|104.9|cambodg\\w*|cambodia\\w*|phnom penh
LA|Laos|13|18.5|103.8|laos|laotien\\w*
MY|Malaisie|13|3.8|109.7|malaisi\\w*|malaysia\\w*|kuala lumpur
SG|Singapour|13|1.35|103.8|singapo\\w*
ID|Indonésie|13|-2.2|117.3|indonesi\\w*|jakarta|prabowo
PH|Philippines|13|11.8|122.9|philippin\\w*|filipino\\w*|manille|manila
CN|Chine|14|36|104|chine|chinois\\w*|china|chinese|pekin|beijing|xi jinping|shanghai|hong-?\\s?kong|taiwan strait
TW|Taïwan|14|23.7|121|taiwan\\w*|taipei|tsmc|lai ching-te
JP|Japon|14|37|138|japon|japonais\\w*|japan|japanese|tokyo|takaichi
KP|Corée du Nord|14|40.2|127.2|coreedunord|pyongyang|kim jong
KR|Corée du Sud|14|36.4|127.8|coreedusud|seoul|lee jae
MN|Mongolie|14|46.8|103|mongoli\\w*
AU|Australie|15|-25.7|134.5|austral\\w*|canberra|sydney
NZ|Nouvelle-Zélande|15|-41.8|171.5|nouvellezelande
PG|Papouasie-Nouvelle-Guinée|15|-6.5|145.2|papouasie
US|États-Unis|16|39.5|-98.5|etats-unis|americain\\w*|united states|usa|washington|maison blanche|white house|trump|pentagon\\w*|marco rubio|jd vance
CA|Canada|16|56.5|-101|canad\\w*|ottawa|mark carney
MX|Mexique|16|23.9|-102.3|mexi\\w*|sheinbaum
CU|Cuba|17|21.6|-79|cuba\\w*|la havane|havana
HT|Haïti|17|18.9|-72.7|haiti\\w*|port-au-prince
PA|Panama|17|8.5|-80.1|panam\\w*
GT|Guatemala|17|15.7|-90.4|guatemal\\w*
HN|Honduras|17|14.8|-86.6|hondur\\w*
NI|Nicaragua|17|12.8|-85|nicaragu\\w*
SV|Salvador|17|13.7|-88.9|el salvador|salvadorien\\w*|bukele
DO|République dominicaine|17|18.9|-70.5|republiquedominicaine
BR|Brésil|18|-10.8|-53|bresil\\w*|brazil\\w*|brasilia|lula
AR|Argentine|18|-35.4|-65.2|argentin\\w*|buenos aires|milei
CO|Colombie|18|3.9|-73.1|colombie\\w*|colombia\\w*|bogota
VE|Venezuela|18|7.1|-66.2|venezuel\\w*|caracas|maduro
PE|Pérou|18|-9.2|-74.4|perou|peruvien\\w*|peru|peruvian\\w*
CL|Chili|18|-35.7|-71.4|chili|chilien\\w*|chile|chilean\\w*
EC|Équateur|18|-1.4|-78.8|equateur|equatorien\\w*|ecuador\\w*|quito
BO|Bolivie|18|-16.7|-64.7|bolivi\\w*
GY|Guyana|18|4.8|-58.9|guyana\\w*`;
  const PAYS = {}, LISTE_PAYS = [];
  PAYS_TABLE.trim().split('\n').forEach(l => {
    const [code, nom, zone, lat, lng, ...formes] = l.split('|');
    const p = { code, nom, zone: +zone, lat: +lat, lng: +lng, re: mots(formes.join('|')) };
    PAYS[code] = p; LISTE_PAYS.push(p);
  });
  // « US » et « UN » se confondent avec des mots courants : on exige les majuscules.
  const RE_US = /(?:^|[^A-Za-z.])U\.?S\.?(?=$|[^A-Za-z])/;
  // Lieux et organisations qui désignent une zone sans désigner un seul pays.
  const LIEUX = [
    [1, mots("sahel|sahelien\\w*|sahelian\\w*|aes|alliance des etats du sahel|alliance of sahel states|liptako\\w*|cedeao|ecowas|jnim|gsim|eigs|isgs|uemoa")],
    [8, mots("moyen-orient|proche-orient|middle east\\w*|golfe persique|persian gulf|gulf states|mer rouge|red sea|bab el-?mandeb|bab al-?mandab")],
    [9, mots("union europeenne|european union|bruxelles|brussels|commission europeenne|otan|nato")],
    [10, mots("mer noire|black sea|balkans|caucase|caucasus")],
    [14, mots("mer de chine|south china sea")]
  ];

  const ZONES = [
    [1, 'Sahel & Afrique de l’Ouest francophone', 'Sahel & AO francophone'], [2, 'Afrique de l’Ouest anglophone & côtière', 'AO anglophone'],
    [3, 'Afrique centrale', 'Afrique centrale'], [4, 'Afrique des Grands Lacs', 'Grands Lacs'], [5, 'Corne & Afrique de l’Est', 'Corne de l’Afrique'],
    [6, 'Afrique australe', 'Afrique australe'], [7, 'Maghreb & Afrique du Nord', 'Maghreb & Égypte'], [8, 'Moyen-Orient', 'Moyen-Orient'],
    [9, 'Europe occidentale & centrale', 'Europe occidentale'], [10, 'Europe orientale, Balkans & Caucase', 'Europe orientale'], [11, 'Asie centrale', 'Asie centrale'],
    [12, 'Asie du Sud', 'Asie du Sud'], [13, 'Asie du Sud-Est', 'Asie du Sud-Est'], [14, 'Extrême-Orient', 'Extrême-Orient'],
    [15, 'Océanie & Pacifique', 'Océanie'], [16, 'Amérique du Nord', 'Amérique du Nord'], [17, 'Amérique centrale & Caraïbes', 'Amér. centrale'], [18, 'Amérique du Sud', 'Amérique du Sud']
  ].map(([id, label, court]) => ({ id, label, court }));
  const ZONE = {}; ZONES.forEach(z => ZONE[z.id] = z);

  /* ---------- THÉMATIQUES (12 codes de la méthode SEMDE) ---------- */
  const THEMES = [
    ['S', 'Sécurité & défense', "attaqu\\w*|attack\\w*|attentat\\w*|embuscade\\w*|ambush\\w*|frappe\\w*|airstrike\\w*|strikes?|missile\\w*|roquette\\w*|rocket\\w*|drones?|bombard\\w*|bombing\\w*|shelling|raids?|offensive\\w*|combat\\w*|fighting|clash\\w*|affrontement\\w*|armee\\w*|army|armed|military|militaire\\w*|soldat\\w*|soldiers?|troops?|troupes?|terroris\\w*|jihad\\w*|djihad\\w*|insurg\\w*|milices?|militia\\w*|rebel\\w*|rebelle\\w*|guerre|war|warfare|tues?|killed|kills?|enlevement\\w*|kidnap\\w*|abduct\\w*|otages?|hostages?|defense|defence|gendarm\\w*|securitaire\\w*|cessez-le-feu|ceasefire|jnim|gsim|eigs|boko haram|iswap|arme|armes|weapons?|vdp|bir"],
    ['D', 'Diplomatie & alliances', "diplomat\\w*|sommet|summit|ambassad\\w*|embass\\w*|traite|treaty|accord|accords|agreement|negociat\\w*|negotiat\\w*|pourparlers|talks|mediat\\w*|sanctions?|resolution|conseil de securite|security council|cedeao|ecowas|onu|union africaine|african union|otan|nato|brics|partenariat\\w*|partnership\\w*|bilateral\\w*|cooperation|visite officielle|state visit|ministre des affaires etrangeres|foreign minister\\w*|affaires etrangeres|foreign affairs|souverainete|sovereignty|alliance\\w*|ultimatum"],
    ['E', 'Économie & ressources', "econom\\w*|agricol\\w*|agriculture|cereali\\w*|recoltes?|cotonni\\w*|petrol\\w*|oil|crude|brent|opep|opec|gaz|gas|gold|orpaill\\w*|aurifere\\w*|coton|cotton|mine|mines|mining|minier\\w*|miniere\\w*|minerai\\w*|minerals?|uranium|lithium|cobalt|coltan|dette|debt|inflation|budget\\w*|fcfa|franc cfa|cfa|banque|bank|fmi|imf|investiss\\w*|invest\\w*|croissance|growth|pib|gdp|marches? financ\\w*|commerce|trade|tariff\\w*|droits de douane|export\\w*|import|imports|importations?|prix|prices?|carburant\\w*|fuel|bourse|stocks?|entreprises?|company|companies"],
    ['L', 'Logistique & corridors', "corridor\\w*|ports?|portuaire\\w*|fret|freight|shipping|navires?|ships?|vessels?|tankers?|petroliers?|conteneurs?|containers?|douane|douanes|customs|route|routes|autoroute\\w*|rail|railway\\w*|chemin de fer|transport\\w*|transit|pipeline\\w*|oleoduc\\w*|gazoduc\\w*|detroit|strait|canal de suez|suez canal|aeroport\\w*|airport\\w*|blocus|blockade\\w*"],
    ['H', 'Humanitaire & social', "humanitair\\w*|humanitarian|refugi\\w*|refugee\\w*|deplaces|deplacees|displac\\w*|famine|faim|hunger|malnutrition|insecurite alimentaire|food insecurity|food security|securite alimentaire|cholera|ebola|epidemi\\w*|epidemic|outbreak|sante|health|hopita\\w*|hospital\\w*|ecole\\w*|school\\w*|education|migrant\\w*|migration\\w*|aide humanitaire|aid|ocha|unhcr|hcr|unicef|pam|wfp|croix-rouge|red cross|pauvrete|poverty|greve|greves"],
    ['I', 'Information & influence', "desinformation|disinformation|misinformation|propagande|propaganda|fake news|infox|influence\\w*|ingerence\\w*|interference|medias?|journalist\\w*|presse|press freedom|censure|censorship|suspend\\w* .{0,20}(?:rfi|bbc|tv5|voa|media\\w*)|soft power|narratif\\w*|narrative\\w*|reseaux sociaux|social media"],
    ['C', 'Climat & environnement', "climat\\w*|climate|environnement\\w*|environment\\w*|secheresse\\w*|drought\\w*|inondation\\w*|flood\\w*|desertification|deforestation|cop3[0-9]|rechauffement|global warming|biodiversite|biodiversity|cyclone\\w*|seisme\\w*|earthquake\\w*|pluies|canicule|heatwave|pollution"],
    ['N', 'Nucléaire & armes stratégiques', "nucleaire\\w*|nuclear|enrichissement|enrichment|aiea|iaea|ogive\\w*|warhead\\w*|balistique\\w*|ballistic|dissuasion|deterrence|hypersoni\\w*|armes chimiques|chemical weapons?|new start"],
    ['M', 'Maritime', "maritime\\w*|naval\\w*|marine nationale|navy|flotte|fleet|mer rouge|red sea|mer noire|black sea|mer de chine|south china sea|pirate\\w*|piracy|piraterie|ormuz|hormuz|bab el-?mandeb|bab al-?mandab|sous-marin\\w*|submarine\\w*|garde-cotes?|coast guard|peche illegale"],
    ['T', 'Technologie & cyber', "cyber\\w*|numerique\\w*|digital\\w*|semi-conducteurs?|semiconductor\\w*|chips?|satellite\\w*|intelligence artificielle|artificial intelligence|piratage informatique|hack\\w*|starlink|fibre optique|telecom\\w*|data cent\\w*|5g"],
    ['P', 'Politique interne & gouvernance', "election\\w*|electoral\\w*|scrutin|vote|votes|voters?|ballot|referendum|transition|gouvernement|government|constitution\\w*|manifestation\\w*|manifestants?|protest\\w*|opposition|opposant\\w*|president|presidente|presidential|presidentielle\\w*|premier ministre|prime minister|remaniement|cabinet|reshuffle|parlement\\w*|parliament\\w*|assemblee|senat|senate|senator|depute\\w*|coup d'etat|putsch\\w*|coup|conseil des ministres|gouverneur|governor|junte|junta|party|parti politique"],
    ['J', 'Justice & droit international', "cpi|icc|cour penale|criminal court|justice|judiciaire\\w*|proces|trial|tribunal|court|courts|juge|judge|enquete judiciaire|crimes? de guerre|war crimes?|condamne\\w*|sentenced|convicted|mandat d'arret|arrest warrant|poursuites|prosecut\\w*|inculp\\w*|charged|genocide|detention|prison\\w*|libere\\w*|corruption|efcc|droits de l'homme|droits humains|human rights"]
  ].map(([code, label, re]) => ({ code, label, re: mots(re) }));
  const THEME = {}; THEMES.forEach(t => THEME[t.code] = t);

  /* ---------- MATRICE DE PERTINENCE (annexe C) : A = active, L = légère, . = hors veille ---------- */
  const COLONNES = ['S', 'D', 'E', 'L', 'H', 'I', 'C', 'P', 'J', 'N', 'M', 'T'];
  const MATRICE = {
    1: 'AAAAAAAAA..L', 2: 'AAAAAAAAA.LL', 3: 'AAAAAAAAA..L', 4: 'AAALALAAL..L', 5: 'AAALAAAAA.AL', 6: 'LAA.LLLLL.LL',
    7: 'AAAAAAAAL.AL', 8: 'AAAALALALAAL', 9: 'LAALLA.LA.LA', 10: 'AAALLALLAALL', 11: 'AAALLLLALL.L', 12: 'LAALLLLLLAAL',
    13: '.LLL..LL..AL', 14: 'LAALLALLLAAA', 15: '.LL...L...LL', 16: 'LAALLA.LLALA', 17: '.LL...L...LL', 18: '.LA.......LL'
  };
  const pertinence = (zone, theme) => (MATRICE[zone] || '')[COLONNES.indexOf(theme)] || '.';

  /* ---------- DESKS ---------- */
  const DESKS = [
    { id: 'A1', nom: 'Cœur AES', zones: [1], themes: 'S, P, D, I, J' },
    { id: 'A2', nom: 'Façade & corridors', zones: [2], themes: 'L, E, S, M' },
    { id: 'A3', nom: 'Afrique élargie', zones: [3, 4, 5], themes: 'S, D, E, H, M' },
    { id: 'A4', nom: 'Maghreb & Méditerranée', zones: [7], themes: 'D, E, L, I, M' },
    { id: 'A5', nom: 'Moyen-Orient & influences', zones: [8], themes: 'D, E, I, N, S' },
    { id: 'A6', nom: 'Desk transverse (puissances & institutions)', zones: [6, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], themes: 'D, E, I, J, T' }
  ];
  const deskDeZone = z => (DESKS.find(d => d.zones.includes(z)) || {}).id || null;

  /* ---------- ORIGINE DES MÉDIAS ---------- */
  const BLOCS = {
    bf: 'Burkina Faso', sahel: 'Sahel', afrique: 'Reste de l’Afrique', france: 'France', occident: 'Autres pays occidentaux',
    moyen_orient: 'Moyen-Orient', russie: 'Russie', chine: 'Chine', turquie: 'Turquie', asie: 'Reste de l’Asie', international: 'ONU, OI et ONG'
  };

  /* ---------- CONFLITS SUIVIS ----------
     « coeur » : le terme suffit à lui seul. « si » : combinaison de pays et de thème. */
  const AES = ['BF', 'ML', 'NE'];
  const a = (p, ...codes) => codes.some(c => p.includes(c));
  // Au Sahel, le titre doit nommer un enjeu de sécurité ou de politique étrangère : une cérémonie locale n'en est pas un.
  const ENJEU_AES = mots("armee|armees|fama|fds|vdp|bir|forces armees|forces de defense|forces combattantes|force unifiee|terroris\\w*|jihad\\w*|djihad\\w*|attaque\\w*|embuscade\\w*|frappes?|drones?|otages?|enleve\\w*|enlevement\\w*|securitaire|insecurite|combats?|blocus|militaires?|soldats?|hommes armes|groupes? armes?|engin explosif|confederation|confederal\\w*|diploma\\w*|affaires etrangeres|cedeao|ecowas|souverainete|sanctions?|coup d'etat|putsch|desinformation|ingerence|expuls\\w*|frontiere\\w*|deplaces internes|army|military|troops|soldiers?|airstrikes?|strikes?|attack\\w*|kidnap\\w*|hostages?|insurg\\w*|gunmen|junta|coup|border|expel\\w*|refugees");
  const ENJEU_EXTERIEUR = mots("sommet|summit|cooperation|partenariat|accords?|agreement|ambassad\\w*|embassy|visite|visit|audience|securite|security|aide|aid|ports?|corridor|mines?|or|gold|uranium|refugies");
  const CONFLITS = [
    { id: 'c_aes', nom: 'Sahel — AES (Burkina Faso, Mali, Niger)', court: 'Sahel / AES', lat: 14.5, lng: -1, depuis: 2012,
      coeur: mots("sahel|sahelien\\w*|sahelian\\w*|jnim|gsim|eigs|isgs|aqmi|aqim|liptako\\w*|alliance des etats du sahel|alliance of sahel states|aes|africa corps|azawad\\w*|fama|vdp"),
      si: (p, th, T) => a(p, ...AES) && (present(T, ENJEU_AES) || (p.length > 1 && present(T, ENJEU_EXTERIEUR))) },
    { id: 'c_iran_il', nom: 'Iran — Israël', court: 'Iran – Israël', lat: 32.4, lng: 53, depuis: 1979,
      coeur: mots("ormuz|hormuz|natanz|fordo|fordow|pasdaran|irgc|gardiens de la revolution|revolutionary guards?"),
      si: (p, th) => a(p, 'IR') && 'SDNELMI'.includes(th) },
    { id: 'c_ukr', nom: 'Ukraine — Russie', court: 'Ukraine – Russie', lat: 48.6, lng: 34.5, depuis: 2014,
      coeur: mots("donbas\\w*|donetsk|zaporij\\w*|zaporizh\\w*|crimee|zelensky\\w*|zelenskiy|guerre en ukraine|war in ukraine|ukraine war"),
      si: (p, th) => a(p, 'UA') || (a(p, 'RU') && 'SN'.includes(th) && !a(p, ...AES, 'CF', 'SD', 'LY', 'SY', 'IR', 'KP')) },
    { id: 'c_gaza', nom: 'Israël — Hamas / Gaza et Liban', court: 'Gaza – Liban', lat: 31.6, lng: 34.6, depuis: 2023,
      coeur: mots("gaza|gazaoui\\w*|hamas|cisjordanie|west bank|rafah|hezbollah|khan younis|khan younes|unrwa"),
      si: (p, th) => a(p, 'PS') || (a(p, 'LB') && a(p, 'IL')) || (a(p, 'IL') && th === 'S' && !a(p, 'IR', 'SY', 'YE')) },
    { id: 'c_sdn', nom: 'Soudan — guerre civile', court: 'Soudan', lat: 15.3, lng: 30.5, depuis: 2023,
      coeur: mots("darfour|darfur|el-?\\s?fasher|kordofan|burhan|hemedti|hemeti|khartoum|port-soudan|port sudan"),
      si: p => a(p, 'SD') },
    { id: 'c_cod', nom: 'RDC — Est (M23 / Rwanda)', court: 'RDC – Est', lat: -1.7, lng: 28.8, depuis: 2021,
      coeur: mots("m23|afc/m23|kivu|nord-kivu|sud-kivu|north kivu|south kivu|goma|bukavu|uvira|walikale|masisi|ituri|fardc|wazalendo"),
      si: p => a(p, 'CD') && a(p, 'RW') },
    { id: 'c_yem', nom: 'Yémen — Houthis / mer Rouge', court: 'Yémen – mer Rouge', lat: 15.4, lng: 44.2, depuis: 2014,
      coeur: mots("houthi\\w*|mer rouge|red sea|bab el-?mandeb|bab al-?mandab|hodeida\\w*|hudaydah|ras isa"),
      si: p => a(p, 'YE') },
    { id: 'c_syr', nom: 'Syrie — transition post-Assad', court: 'Syrie', lat: 35, lng: 38.5, depuis: 2011,
      coeur: mots("al-?charaa|al-?sharaa|idleb|idlib|rojava|forces democratiques syriennes|syrian democratic forces"),
      si: p => a(p, 'SY') },
    { id: 'c_tai', nom: 'Taïwan — Chine', court: 'Taïwan', lat: 23.7, lng: 121, depuis: 1949,
      coeur: mots("detroit de taiwan|taiwan strait|lai ching-te"),
      si: (p, th) => a(p, 'TW') && (a(p, 'CN') || 'SDNMTI'.includes(th)) },
    { id: 'c_kor', nom: 'Péninsule coréenne — axe Russie / Corée du Nord', court: 'Corées', lat: 38.6, lng: 127.3, depuis: 1953,
      coeur: mots("coreedunord|pyongyang|kim jong"),
      si: (p, th) => a(p, 'KP') || (a(p, 'KR') && 'SN'.includes(th)) }
  ];
  const CONFLIT = {}; CONFLITS.forEach(c => CONFLIT[c.id] = c);

  /* ---------- ÉVÉNEMENTS (servent aux alertes) ---------- */
  const HORS_SUJET = mots("football\\w*|foot|volley\\S*|handball\\w*|tournoi\\w*|tournament\\w*|championnat\\w*|frappe fort|\\S+eme but|buts? contre|d1|d2|leopards|faso loto|loto|lonab|pmu'?b|tirage|faire-part|remerciements|necrologi\\w*|obituary|avis de recrutement|appel d'offres|avis d'appel|vente aux encheres|footballeur\\w*|coupe du monde|world cup|coupe d'afrique|afcon|can 20\\d\\d|fifa|caf|uefa|premier league|ligue 1|ligue 2|la liga|serie a|bundesliga|champions league|ligue des champions|europa league|matchs?|matches|buteur|striker|midfielder|goalkeeper|winger|hat-trick|entraineur|head coach|transfer window|mercato|olympi\\w*|athletisme|basket\\w*|nba|tennis|grand slam|cricket|t20|rugby|golf|cyclisme|cycling|tour du faso|boxing|boxe|formula 1|formula one|grand prix|marathon|super eagles|black stars|etalons|lions de la teranga|elephants de cote|manchester united|manchester city|arsenal|chelsea|liverpool fc|tottenham|real madrid|fc barcelon\\w*|psg|juventus|ballon d'or|horoscope|recettes?|recipe\\w*|celebrity|celebrities|nollywood|hollywood|bollywood|box office|netflix|grammy\\w*|concert|album|singer|rapper|actress|actor|chanteur|chanteuse|miss univers\\w*|miss world|fashion|lottery|loterie|jeux video|wedding|mariage de");
  const ANALYSE = mots("analyse|analysis|decryptage|retrospective|chronique|editorial|edito|tribune|entretien|interview|podcast|revue de presse|press review|que retenir|comprendre|pourquoi|why|how|comment|portrait|grand angle|debat|opinion|point de vue|billet|explained|explainer|timeline|a look back|histoire|history|anniversaire|anniversary|commemor\\w*|hommage|tribute|en images|in pictures|book review|quiz|fact-?\\s?check|ce que l'on sait|what we know|bilan de l'annee|year in review|dossier|lecon|lecons|lessons?|(?:un|deux|trois|quatre|cinq|dix|\\d+) ans? apres|(?:one|two|three|four|five|ten|\\d+) years? (?:after|on|later)");
  const INCERTAIN = mots("pourrai\\w*|could|may|might|risk of|risque de|risks?|menace de|threaten\\w*|fears?|craint|craintes?|exercice\\w*|exercise|drill|drills|simulation|plaide|appelle a|calls? for|urges?|warns?|avertit|previent|prevent|eviter|projet de");
  const TREVE = "(?:cessez-le-feu|ceasefire|cease-fire|treve|truce|accords? de paix|peace (?:deal|agreement|accord)|traite de paix|peace treaty)";
  const TYPES = [
    ['coup', 'Coup de force', 5, "coup d'etat|coups d'etat|putsch|putschs|coup attempt|attempted coup|military takeover|mutinerie\\w*|mutiny|foiled coup"],
    ['prise', 'Prise ou perte de territoire', 4, "s'empare\\w*|prend\\w* le controle|prennent le controle|prise de controle|tombe aux mains|reprend\\w* (?:la ville|le controle|kidal|goma|bukavu)|seizes? control|seized control|captures? (?:the )?(?:town|city|village|base|key)|captured (?:the )?(?:town|city|village|base|key)|falls to (?:the )?(?:m23|rebels?|jihad\\w*|rsf|russia\\w*|terrorists?|insurgents?)|overruns?|overran|recaptur\\w*"],
    ['nucleaire', 'Nucléaire', 4, "essai nucleaire|nuclear test|frappe nucleaire|nuclear strike|tir de missiles? balistiques?|ballistic missile (?:launch|test)|(?:fires?|launch\\w*|test-?\\s?fires?) (?:\\w+ )?(?:ballistic )?missiles?|tire\\w* (?:\\w+ )?missiles?"],
    ['attaque', 'Attaque', 3, "attaque|attaques|attaquee?s?|attack|attacks|attacked|attentat\\w*|embuscade\\w*|ambush\\w*|massacre\\w*|frappes?|airstrikes?|air strikes?|drone strikes?|missile strikes?|strikes? (?:on|kills?|hits?|near|in)|bombarde\\w*|bombing\\w*|bombed|shelling|suicide bomber|kamikaze|raid|raids|assaut|assault on|gunmen|hommes armes|(?:civils?|soldats?|militaires?|personnes|civilians?|soldiers?|people|troops) (?:\\S+ )?(?:tues|tuees|killed|executes)|(?:tues|tuees|killed) (?:par|by)|explosion|blast|affrontement\\w*|clashes|combats|fighting"],
    ['otages', 'Prise ou libération d’otages', 3, "enlevement\\w*|enleves|enlevees|kidnap\\w*|abduct\\w*|otages?|hostages?"],
    ['accord', 'Accord ou trêve', 3, "(?:signe\\w*|signs?|signing|conclu\\w*|agree|agrees|agreed|reach\\w*|accept\\w*|annonc\\w*|announc\\w*|declar\\w*|proclam\\w*|exten\\w*|prolong\\w*) (?:\\S+ ){0,6}?" + TREVE + "|" + TREVE + " (?:\\S+ ){0,3}?(?:signee?s?|signed|agreed|reached|announced|annoncee?s?|conclue?s?|takes effect|comes into force|en vigueur|prolongee?s?|extended)"],
    ['rupture', 'Rupture diplomatique', 3, "rupture des relations|rompt\\w* (?:ses |les )?relations|severs? (?:diplomatic )?(?:ties|relations)|cuts? (?:diplomatic )?ties|expuls\\w* (?:l'|un |une |des |the )?(?:ambassad\\w*|diplomat\\w*)|expels? \\w* ?(?:ambassador|diplomats?|envoy)|rappelle son ambassadeur|recalls? (?:its |their )?ambassador|se retire de la cedeao|ferme\\w* (?:la |sa |ses |les )?frontieres?|clos\\w* (?:its |the )?borders?"],
    ['humanitaire', 'Crise humanitaire', 2, "famine|cholera|ebola|epidemie|outbreak|etat d'urgence|state of emergency|inondations meurtrieres|deadly floods?|seisme|earthquake|naufrage|shipwreck|capsiz\\w*|deplacement massif|mass displacement"],
    ['sanction', 'Sanction ou blocus', 2, "sanctionne\\w*|impose\\w* (?:new |de nouvelles |des )?sanctions|nouvelles sanctions|new sanctions|embargo|blocus|blockade|gel des avoirs"]
  ].map(([id, label, poids, re]) => ({ id, label, poids, re: mots(re) }));
  const TYPE = {}; TYPES.forEach(t => TYPE[t.id] = t);
  // Accident, fait divers ou intempérie : ce sont des morts, pas un événement géopolitique.
  const FAIT_DIVERS = mots("voies publiques|deguerpi\\w*|installations (?:\\S+ ){0,2}?enlevees|ordures|gravats|accident\\w*|crash of bus|bus crash|car crash|road crash|collision|noyade\\w*|drown\\w*|incendie\\w*|house fire|market fire|foudre|lightning|robbers?|robbery|voleurs?|viol|rape\\w*|meurtre de|murder of|husband|wife|epoux|epouse|snake|chien\\w*|dogs?|suicide of|cult\\w* clash|heart attack|crise cardiaque|verbal attack|panic attack|cyber\\w*|(?:attacks?|attaque\\w*|slams?|blasts?) (?:\\S+ ){0,2}?(?:opposition|critics|president|gouvernement|government|ministre|minister)|vehicules (?:qui (?:seront|sont|ont ete) )?enleves|fourriere|attaques? contre la (?:liberte|democratie)");
  // Un verbe comme « attaquer » ne suffit pas : il faut des morts, un acteur armé ou un conflit suivi.
  const ARMES = mots("armee?s?|army|military|militaires?|soldats?|soldiers?|troops?|troupes?|terroris\\w*|jihad\\w*|djihad\\w*|jnim|gsim|eigs|iswap|boko haram|bandits?|gunmen|hommes armes|rebel\\w*|milic\\w*|militia\\w*|vdp|drones?|missiles?|roquettes?|rockets?|frappes?|airstrikes?|convois?|convoy|base|camp|village\\w*|civils?|civilians?|kamikaze|suicide bomber|ied|explosif\\w*");
  const JUGE = mots("condamne\\w*|proces|juges?|jugement|sentenced|trial|convicted|jailed|tribunal|court|en fuite");
  const NOMBRES = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30, dizaines: 20, centaines: 200, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, dozens: 20, scores: 20, hundreds: 200 };
  const N = '(\\d{1,4}|' + Object.keys(NOMBRES).join('|') + ')';
  const RE_MORTS = [
    new RegExp("(?<![a-z0-9])" + N + "\\s+(?:\\w+\\s+){0,3}?(?:morts?|tues?|tuees?|dead|killed|die|died|victimes)(?![a-z0-9])"),
    new RegExp("(?<![a-z0-9])(?:tue|tuent|kills?|killed|killing|kill|claims?|fait|font|leaves?|left)\\s+(?:au moins |at least |plus de |more than |over |environ |about |some |nearly |pres de )?" + N + "(?![a-z0-9%])")
  ];
  function morts(t) {
    let max = 0;
    for (const re of RE_MORTS) { const m = t.match(re); if (m) { const v = NOMBRES[m[1]] || +m[1]; if (v > max && v < 3000) max = v; } }
    return max;
  }

  /* ---------- ANALYSE D'UN ARTICLE ---------- */
  const NIGER_PAYS = mots("niger republic|republic of niger|nigerien\\w*|niamey|tiani|agadez|aes|sahel");
  function analyser(titre, resume, source) {
    const src = source || {};
    const T = norm(titre), R = norm(resume);
    const hors = present(T, HORS_SUJET);
    const poids = {}, zones = {};
    for (const p of LISTE_PAYS) {
      let n = 3 * compte(T, p.re) + Math.min(3, compte(R, p.re));
      if (p.code === 'US') n += 3 * (RE_US.test(titre || '') ? 1 : 0);
      if (n) { poids[p.code] = n; zones[p.zone] = (zones[p.zone] || 0) + n; }
    }
    // La presse nigériane écrit « Niger » pour l'État de Niger, au Nigeria : on exige un signe du pays voisin.
    if (src.pays === 'NG' && poids.NE && !present(T + R, NIGER_PAYS)) { zones[1] -= poids.NE; delete poids.NE; if (!(zones[1] > 0)) delete zones[1]; }
    // Une dépêche locale ne nomme pas toujours son propre pays.
    if (!Object.keys(poids).length && src.local && PAYS[src.pays]) { poids[src.pays] = 1; zones[PAYS[src.pays].zone] = 1; }
    for (const [z, re] of LIEUX) { const n = 3 * compte(T, re) + Math.min(2, compte(R, re)); if (n) zones[z] = (zones[z] || 0) + n; }
    const classe = Object.entries(poids).sort((x, y) => y[1] - x[1]);
    // On ne retient un pays cité seulement en passant que s'il compte autant que les autres.
    const seuil = classe.length ? Math.max(1, classe[0][1] * 0.34) : 1;
    const pays = classe.filter(([, n]) => n >= seuil).slice(0, 5).map(([c]) => c);
    // À égalité, la zone africaine l'emporte : la veille est lue au prisme de l'AES.
    const zone = Object.entries(zones).sort((x, y) => y[1] - x[1] || x[0] - y[0]).map(([z]) => +z)[0] || null;
    let theme = null, best = 0;
    for (const t of THEMES) { const n = 3 * compte(T, t.re) + Math.min(3, compte(R, t.re)); if (n > best) { best = n; theme = t.code; } }
    const conflits = hors ? [] : CONFLITS.filter(c => present(T, c.coeur) || c.si(pays, best >= 2 ? theme : 'x', T) || compte(R, c.coeur) >= 2).map(c => c.id);

    // Gravité : uniquement d'après le titre, car le corps d'un article emploie ces mots de façon abstraite.
    let type = null, g = 0;
    if (!hors && !present(T, ANALYSE) && !present(T, FAIT_DIVERS)) {
      for (const t of TYPES) if (present(T, t.re) && t.poids > g) { g = t.poids; type = t.id; }
      if (type) {
        const m = morts(T);
        if (type === 'attaque' && !m && !conflits.length && !present(T, ARMES)) g = 1;
        if ((type === 'attaque' || type === 'prise') && theme !== 'S' && !m) g = Math.min(g, 2);
        if (m >= 50) g += 3; else if (m >= 10) g += 2; else if (m >= 3) g += 1;
        if (present(T, INCERTAIN)) g -= 2;
        if (type === 'coup' && present(T, JUGE)) g -= 2;                    // procès d'un ancien coup de force
        if (/\?/.test(titre)) g -= 1;
        if (g <= 1) { g = 0; type = null; }
      }
    }
    return { pays, zone, theme, conflits, type, g, hors };
  }

  /* ---------- REPRISES : un même fait rapporté par plusieurs sources ---------- */
  const VIDES = new Set('avec dans pour plus sans sous leur leurs cette entre apres avant contre selon depuis pendant vers chez dont tout tous elle elles nous vous sont etre avoir fait faire mais comme aussi deux trois ainsi encore autre autres nouveau nouvelle nouveaux the and for with from that this have has been will after over into amid says said their they more than about against news live update video photos what when where which while also first new year years people president government minister ministre gouvernement dit annonce during between under could would'.split(' '));
  function empreinte(titre) {
    const out = new Set();
    for (const m of norm(titre).trim().split(/[\s']+/)) { if ((m.length > 3 || /^\d{2,}$/.test(m)) && !VIDES.has(m)) out.add(m.slice(0, 6)); }
    return [...out];
  }
  function grouper(items) {
    // items : {titre, d (ms), s (source)} ; renvoie pour chacun {k: groupe, n: sources distinctes}
    const ordre = items.map((_, i) => i).sort((x, y) => items[x].d - items[y].d);
    const mots_ = items.map(it => empreinte(it.titre));
    const freq = new Map(); mots_.forEach(l => l.forEach(m => freq.set(m, (freq.get(m) || 0) + 1)));
    const index = new Map(), groupe = new Array(items.length).fill(-1), membres = [];
    const FENETRE = 40 * HEURE;
    for (const i of ordre) {
      const l = mots_[i], vus = new Map();
      if (l.length >= 3) for (const m of l) {
        const f = freq.get(m); if (f > 400) continue;
        for (const j of index.get(m) || []) if (items[i].d - items[j].d <= FENETRE) vus.set(j, (vus.get(j) || 0) + 1);
      }
      let choix = -1, score = 0;
      for (const [j, n] of vus) {
        // Il faut au moins un mot rare en commun, sinon « attaque Mali armée » rapprocherait tout.
        if (n < 3) continue;
        const s = n / Math.min(l.length, mots_[j].length), u = n / (l.length + mots_[j].length - n);
        const rares = l.filter(m => mots_[j].includes(m) && freq.get(m) <= 60).length;
        if (rares >= 2 && s >= 0.5 && u >= 0.33 && s > score) { score = s; choix = j; }
      }
      if (choix >= 0) { groupe[i] = groupe[choix]; membres[groupe[i]].push(i); }
      else { groupe[i] = membres.length; membres.push([i]); }
      for (const m of l) { if (!index.has(m)) index.set(m, []); index.get(m).push(i); }
    }
    const nb = membres.map(l => new Set(l.map(i => items[i].s)).size);
    return groupe.map((k, i) => ({ k, n: nb[k] }));
  }

  /* ---------- NIVEAU D'ALERTE ----------
     3 = critique, 2 = élevée, 1 = à suivre, 0 = aucune.
     Points = gravité du fait + proximité avec le Burkina Faso + reprises − source peu fiable. */
  const LIMITROPHES = ['BJ', 'TG', 'CI', 'GH'];                          // partagent une frontière avec le Burkina Faso
  const VOISINS = LIMITROPHES.concat(['NG', 'DZ', 'MR', 'SN', 'GN', 'TD', 'LY']); // … ou avec le Mali et le Niger
  function proximite(pays, conflits) {
    if (pays.includes('BF')) return 4;
    if (a(pays, 'ML', 'NE') || conflits.includes('c_aes')) return 3;
    if (a(pays, ...LIMITROPHES)) return 2;
    return conflits.length || a(pays, ...VOISINS) ? 1 : 0;
  }
  function niveau(it, cote) {
    if (!it.g) return 0;
    const prox = proximite(it.p, it.c);
    if (!prox) return 0;
    let pts = it.g + prox + (it.n >= 4 ? 2 : it.n >= 2 ? 1 : 0);
    if (cote === 'D' || cote === 'E') pts -= it.n >= 2 ? 1 : 2;
    if (pts >= 9 && it.g >= 4 && it.y !== 'humanitaire') return 3;
    if (pts >= 7) return 2;
    return pts >= 5 ? 1 : 0;
  }

  /* ---------- OUTILS DE DATE ET D'IDENTIFIANT ---------- */
  function hacher(s) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); return (h1 >>> 0).toString(36).padStart(7, '0').slice(-7); }
  function cle(lien) { return hacher(String(lien || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/#.*$/, '').replace(/[?&](?:utm_[^&]*|at_[^&]*|xtor=[^&]*|traffic_source=[^&]*|CMP=[^&]*)/gi, '').replace(/[?/]+$/, '').toLowerCase()); }
  const jourDe = ms => new Date(ms).toISOString().slice(0, 10);
  const MOIS = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11, janvier: 0, fevrier: 1, mars: 2, avril: 3, mai: 4, juin: 5, juillet: 6, aout: 7, septembre: 8, octobre: 9, novembre: 10, decembre: 11 };
  /* Renvoie une date en millisecondes, ou null : une date illisible n'est JAMAIS remplacée par « maintenant ». */
  function lireDate(v) {
    const s = String(v == null ? '' : v).trim(); if (!s) return null;
    let m = s.match(/^(\d{2})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2})/);                     // AIEA : 26-12-21 09:46
    if (m) return Date.UTC(2000 + +m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    m = norm(s).trim().match(/^(?:[a-z]+ )?([a-z]+) (\d{1,2}) (\d{4})(?: - (\d{1,2}) (\d{2}))?/); // Crisis Group : Friday, December 18, 2026 - 17:40
    if (m && m[1] in MOIS) return Date.UTC(+m[3], MOIS[m[1]], +m[2], +(m[4] || 12), +(m[5] || 0));
    m = norm(s).trim().match(/^(?:[a-z]+ )?(\d{1,2}) ([a-z]+) (\d{4})(?: (\d{1,2}) (\d{2}))?/);   // 21 décembre 2026
    if (m && m[2] in MOIS && !(m[2] === 'may' && m[4])) return Date.UTC(+m[3], MOIS[m[2]], +m[1], +(m[4] || 12), +(m[5] || 0));
    const t = Date.parse(s.replace(/\bCET\b/, '+0100').replace(/\bCEST\b/, '+0200'));
    return Number.isNaN(t) || t < Date.UTC(2000, 0, 1) ? null : t;
  }
  /* Beaucoup de flux répètent le titre au début du résumé : on ne garde que ce qui le suit. */
  function sansTitre(resume, titre) {
    const r = String(resume || ''), b = r.toLowerCase(), t = String(titre || '').toLowerCase().trim(); if (t.length < 12) return r;
    let k = b.indexOf(t), f = t.length; if (k < 0) { f = Math.min(t.length, 45); k = b.indexOf(t.slice(0, f)); if (k < 0) return r; if (f < t.length) return r.slice(0, k).trim().length > 40 ? r : ''; }
    const suite = r.slice(k + f).replace(/^[\s.:;,–—-]+/, ''); return suite.length < 30 ? '' : suite[0].toUpperCase() + suite.slice(1);
  }
  /* Certains sites écrivent en gras avec des lettres mathématiques : on rétablit l'alphabet ordinaire, sans quoi ni la recherche ni le classement ne les lisent. */
  const alphabet = s => s.replace(/[\u{1D400}-\u{1D7FF}]/gu, c => c.normalize('NFKC')).normalize('NFC');
  /* « L'article X est apparu en premier sur Y » : formule ajoutée par le logiciel du site, qui n'apprend rien. */
  const sansFormule = s => { const r = s.replace(/(?:L[’']article|Cet article|The post|The article)\s(?:(?!L[’']article|The post).){0,300}?\s?(?:est apparu en premier sur|appeared first on|first appeared on)\s.{0,60}$/i, '').trim(); return r === s.trim() || !r || /[.!?…»)]$/.test(r) ? r : r + '…'; };
  /* Maliactu ouvre chaque résumé par sa propre présentation (« Informations sur le Mali… ») : le classement ne lit qu'à partir du titre. */
  const sansEnTete = (resume, titre) => { const k = titre.length < 12 ? -1 : resume.toLowerCase().indexOf(titre.toLowerCase()); return k > 0 ? resume.slice(k) : resume; };
  const propre = (s, max) => { const t = alphabet(String(s == null ? '' : s)).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); if (t.length <= max) return t; const c = t.slice(0, max); return c.slice(0, Math.max(max - 25, c.lastIndexOf(' '))).trim() + '…'; };

  /* ---------- MISE EN ORDRE ----------
     Regroupe les reprises, calcule les niveaux d'alerte et compte les alertes de chaque jour.
     L'agent la rappelle après la traduction, pour rapprocher une dépêche anglaise d'une dépêche française. */
  function finaliser(items, S, jours, maintenant) {
    const G = grouper(items.map(it => ({ titre: it.f || it.t, d: Date.parse(it.d), s: it.s })));
    items.forEach((it, i) => { it.k = G[i].k; it.n = G[i].n; delete it.l; });
    // Au-delà de 60 heures, un conflit lointain ne garde que les faits graves, repris, ou venus d'un centre de recherche.
    items = items.filter(it => maintenant - Date.parse(it.d) < 2.5 * JOUR || it.g || it.n > 1 || (S[it.s] || {}).cote === 'A' || it.c.includes('c_aes') || a(it.p, ...AES));
    // Un groupe porte un seul numéro stable : l'identifiant de sa première dépêche.
    const tete = {}; items.slice().sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : x.id < y.id ? -1 : 1)).forEach(it => { if (!(it.k in tete)) tete[it.k] = it.id; });
    items.forEach(it => {
      it.k = tete[it.k]; const l = niveau(it, (S[it.s] || {}).cote);
      if (l) it.l = l; else delete it.l;
      if (it.k === it.id) delete it.k; if (it.n < 2) delete it.n;
    });
    items.sort((x, y) => (x.d < y.d ? 1 : x.d > y.d ? -1 : x.id < y.id ? -1 : 1));

    // Alertes distinctes par jour (une seule par événement), recalculées sur la durée de l'archive.
    const parJour = {};
    items.forEach(it => { if (!it.l) return; const j = it.d.slice(0, 10), k = it.k || it.id; (parJour[j] = parJour[j] || {})[k] = Math.max((parJour[j] || {})[k] || 0, it.l); });
    Object.keys(jours).forEach(j => {
      if (maintenant - Date.parse(j + 'T00:00Z') > DUREE_ARCHIVE) return;
      const v = Object.values(parJour[j] || {}); jours[j].al = [1, 2, 3].map(l => v.filter(x => x === l).length);
    });
    return items;
  }
  function reordonner(r, sources, maintenant) {
    const S = {}; sources.forEach(s => S[s.id] = s);
    r.veille.items = finaliser(r.veille.items, S, r.stats.jours, maintenant); return r;
  }

  /* ---------- PASSAGE DE COLLECTE ----------
     etat   : { veille:{items}, stats:{jours,sources}, vus:{cle:jour} } (vide au premier passage)
     bruts  : [{title, link, pubDate, description, sourceId}]
     sante  : { idSource : {n, e} }   n = articles reçus, e = message d'erreur
     Renvoie le nouvel état, sans modifier l'ancien. */
  function passage(etat, bruts, sante, sources, maintenant) {
    const S = {}; sources.forEach(s => S[s.id] = s);
    const jours = JSON.parse(JSON.stringify((etat.stats && etat.stats.jours) || {}));
    const suivi = JSON.parse(JSON.stringify((etat.stats && etat.stats.sources) || {}));
    const vus = Object.assign({}, etat.vus || {});
    const archive = new Map(((etat.veille && etat.veille.items) || []).filter(it => S[it.s]).map(it => [it.id, Object.assign({}, it)]));
    let nouveaux = 0, sansDate = 0, anciens = 0;

    for (const b of bruts) {
      const src = S[b.sourceId]; if (!src || !b.title || !/^https?:\/\//i.test(b.link || '')) continue;
      const id = cle(b.link); let d = lireDate(b.pubDate), inconnue = false;
      if (vus[id]) { if (d === null) vus[id] = jourDe(maintenant); continue; }   // un article sans date reste « déjà vu » tant que le flux le montre
      if (d === null || d > maintenant + JOUR) { d = maintenant; inconnue = true; sansDate++; }
      else if (d > maintenant) d = maintenant;                              // décalage horaire mal déclaré
      if (maintenant - d > DUREE_ARCHIVE) { anciens++; continue; }
      const jour = jourDe(d); vus[id] = jour; nouveaux++;
      const titre = propre(b.title, 260), texte = sansEnTete(propre(b.description, 1500), titre);
      const x = analyser(titre, texte, src);

      const J = jours[jour] || (jours[jour] = { t: 0, bf: 0, aes: 0, c: {}, z: {}, h: {}, b: {}, ba: {}, zt: {}, p: {}, s: {} });
      J.s = J.s || {}; J.s[src.id] = (J.s[src.id] || 0) + 1;
      if (x.hors) { J.x = (J.x || 0) + 1; continue; }                       // sport et divertissement : hors statistiques
      const plus = (o, k) => { o[k] = (o[k] || 0) + 1; };
      const estAES = a(x.pays, ...AES) || x.conflits.includes('c_aes');
      J.t++; if (x.pays.includes('BF')) J.bf++; if (estAES) { J.aes++; plus(J.ba, src.bloc); }
      plus(J.b, src.bloc); x.conflits.forEach(c => plus(J.c, c)); x.pays.forEach(p => plus(J.p, p));
      if (x.zone) plus(J.z, x.zone); if (x.theme) plus(J.h, x.theme);
      if (x.zone && x.theme) plus(J.zt, x.zone + x.theme);

      const rel = x.zone && x.theme ? pertinence(x.zone, x.theme) : '.';
      if (!estAES && !x.conflits.length && !x.g && rel !== 'A') continue;   // compté, mais pas archivé
      const it = { id, t: titre, u: b.link.replace(/([?&])(?:utm_[^&#]*|at_medium[^&#]*|at_campaign[^&#]*|traffic_source=[^&#]*)/gi, '$1').replace(/[?&]+(?=#|$)/, ''), d: new Date(d).toISOString().slice(0, 16) + 'Z', s: src.id, p: x.pays, z: x.zone, h: x.theme, c: x.conflits };
      const res = propre(sansTitre(sansFormule(propre(b.description, 1500)), titre), estAES ? 260 : 160); if (res && norm(res).slice(0, 60) !== norm(titre).slice(0, 60)) it.r = res;
      if (x.g) { it.g = x.g; it.y = x.type; }
      if (inconnue) it.i = 1;
      archive.set(id, it);
    }

    // Un flux garde environ douze heures d'articles : au-delà, une partie de la journée a été manquée et on le note.
    const precedent = Date.parse((etat.stats && etat.stats.genere) || '');
    if (maintenant - precedent > 12 * HEURE) for (let h = precedent; h < maintenant - 12 * HEURE; h += HEURE / 2) {
      const j = jourDe(h), J = jours[j]; if (J) J.m = Math.round(((J.m || 0) + 0.5) * 10) / 10;
    }

    // Archive : 7 jours pour ce qui touche l'AES, ses voisins ou un conflit suivi ; 48 h pour le reste.
    const deja = new Set();
    let items = [...archive.values()].filter(it => {
      const double = it.s + norm(it.t); if (deja.has(double)) return false; deja.add(double);   // même titre, même source, autre lien
      const age = maintenant - Date.parse(it.d);
      const coeur = it.c.length || a(it.p, ...AES) || it.g;
      const voisin = a(it.p, ...VOISINS);
      if (age > 3 * JOUR && it.r && !it.c.includes('c_aes') && !a(it.p, ...AES)) delete it.r;   // résumé inutile passé trois jours
      return age <= (coeur ? DUREE_ARCHIVE : voisin ? 2 * JOUR : 1 * JOUR);
    });
    items = finaliser(items, S, jours, maintenant);

    // Santé des sources : date du dernier article reçu, et dernière erreur.
    const iso = new Date(maintenant).toISOString();
    sources.forEach(s => {
      const r = sante[s.id]; if (!r) return;
      const x = suivi[s.id] || (suivi[s.id] = {});
      if (r.d) x.d = r.d;
      if (r.n > 0) { x.ok = iso; delete x.e; } else { x.e = r.e || 'répond, mais ne donne aucun article'; if (!x.ko || (x.ok && x.ko < x.ok)) x.ko = iso; }
    });
    Object.keys(suivi).forEach(id => { if (!S[id]) delete suivi[id]; });

    const limite = n => jourDe(maintenant - n * JOUR);
    Object.keys(jours).forEach(j => { if (j < limite(DUREE_STATS)) delete jours[j]; else if (j < limite(DUREE_DETAIL)) delete jours[j].s; });
    Object.keys(vus).forEach(k => { if (vus[k] < limite(9)) delete vus[k]; });

    const repond = Object.values(sante).filter(r => r.n > 0).length;
    return {
      veille: { genere: iso, sources: { total: sources.length, repond }, items },
      stats: { genere: iso, ruptures: (etat.stats && etat.stats.ruptures) || [], jours: Object.fromEntries(Object.entries(jours).sort((x, y) => (x[0] < y[0] ? -1 : 1))), sources: suivi },
      vus,
      bilan: { nouveaux, sansDate, anciens, archives: items.length }
    };
  }

  /* Extrait qui ouvre le site sans attendre la liste entière : toutes les alertes de la semaine,
     l'AES des deux derniers jours et les faits les plus repris. Mêmes dépêches, mêmes groupes : l'accueil ne change pas. */
  function accueil(veille) {
    const fin = Date.parse(veille.genere), G = {}, estAES = it => a(it.p, ...AES) || it.c.includes('c_aes'); veille.items.forEach(it => { const k = it.k || it.id; (G[k] = G[k] || []).push(it); });
    const L = Object.values(G).map(l => ({ l, ms: Math.max(...l.map(it => Date.parse(it.d))), n: new Set(l.map(it => it.s)).size })), age = g => (fin - g.ms) / HEURE;
    const forts = L.filter(g => g.l.some(it => it.l) || age(g) <= 50 && g.l.some(estAES)), pris = new Set(forts);
    const repris = L.filter(g => !pris.has(g) && age(g) <= 40 && g.n >= 3).sort((x, y) => y.n - x.n || y.ms - x.ms).slice(0, 15), ids = new Set();
    forts.concat(repris).forEach(g => g.l.forEach(it => ids.add(it.id)));
    return { genere: veille.genere, sources: veille.sources, items: veille.items.filter(it => ids.has(it.id)).map(it => { if (!it.r || estAES(it)) return it; const c = Object.assign({}, it); delete c.r; return c; }) };
  }

  /* ---------- LECTURE STATISTIQUE ---------- */
  const somme = (jours, liste, f) => liste.reduce((s, j) => s + (jours[j] ? f(jours[j]) || 0 : 0), 0);
  function periode(jours, fin, n) { const out = []; const base = Date.parse(fin + 'T00:00Z'); for (let i = n - 1; i >= 0; i--) out.push(jourDe(base - i * JOUR)); return out; }

  racine.GW = {
    JOUR, HEURE, norm, mots, compte, present, PAYS, LISTE_PAYS, ZONES, ZONE, THEMES, THEME, COLONNES, MATRICE, pertinence,
    DESKS, deskDeZone, BLOCS, CONFLITS, CONFLIT, AES, VOISINS, TYPES, TYPE, analyser, empreinte, grouper, proximite, niveau,
    cle, jourDe, lireDate, propre, sansTitre, passage, reordonner, accueil, somme, periode,
    NIVEAUX: { 3: 'Critique', 2: 'Élevée', 1: 'À suivre' }
  };
})(typeof window !== 'undefined' ? window : globalThis);
