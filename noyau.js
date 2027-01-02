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
    [/\bbrigades (?:du |de )?hezbollah\b/g, 'kataebhezbollah'], [/\bnew delhi\b/g, 'newdelhi'], [/\bbenin city\b/g, 'benincity']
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
SD|Soudan|5|15.5|30.3|soudan|soudanais\\w*|sudan|sudanese|khartoum|darfour|darfur|el-?\\s?fasher|kordofan|burhan|hemedti|port-soudan|port sudan|gedaref|gadaref|nil bleu|blue nile|djebel marra|jebel marra|nyala|el-?obeid|omdurman|omdourman|kassala
SS|Soudan du Sud|5|7.3|30.2|soudandusud|juba|salva kiir|riek machar
ET|Éthiopie|5|9.1|40|ethiopi\\w*|addis-?\\s?abeba|addis ababa|tigray|tigre|abiy|metema|gondar|amhara|oromia|mekele|mekelle
ER|Érythrée|5|15.4|38.8|erythre\\w*|eritrea\\w*|asmara
DJ|Djibouti|5|11.7|42.6|djibouti\\w*
SO|Somalie|5|5|45.9|somali\\w*|mogadiscio|mogadishu|al-?\\s?shabaab|shebab\\w*|chabab\\w*|puntland|hudur|kismayo|baidoa|jubaland|garowe|bosaso|galkayo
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
IR|Iran|8|32.6|54.3|iran|iranien\\w*|iranian\\w*|teheran|tehran|khamenei|pezeshkian|araghchi|pasdaran|irgc|ormuz|hormuz|natanz|ispahan|isfahan|fordow?|abadan|machhad|mashhad|mechhed|chiraz|shiraz|tabriz|qom|bandar abbas|mahshahr|khouzistan|khuzestan|bouchehr|bushehr|kharg|sistan|shazand|ahvaz|kermanchah|kermanshah|pardis|cgri|gardiens de la revolution|gardes de la revolution|revolutionary guards?|(?:republique islamique|islamic republic)(?! (?:de |of |du |d')?(?:mauritani\\w*|pakistan|afghanistan|gambi\\w*))
IL|Israël|8|31.4|35|israel|israelien\\w*|israeli|israelis|netanya[h]?ou|netanyahu|tel-?\\s?aviv|tsahal|idf|(?<!east )jerusalem(?!-est)|haifa|beer-?sheva|beersheba|ashdod|ashkelon|eilat|ben[- ]gourion|ben[- ]gurion|eisenkot|eizenkot|eysenkot|knesset|neguev|negev
PS|Palestine|8|31.9|35.3|palestin\\w*|gaza|gazaoui\\w*|hamas|cisjordanie|west bank|jerusalem-est|east jerusalem|rafah|ramallah|khan younis|khan younes|jenine|jenin|naplouse|nablus|hebron|tulkarem|tulkarm|jabalia|al-?aqsa
LB|Liban|8|33.9|35.9|liban|libanais\\w*|lebanon|lebanese|beyrouth|beirut|hezbollah|baalbek|bekaa|sud-liban
SY|Syrie|8|35|38.5|syri\\w*|damas|damascus|alep|aleppo|al-?charaa|al-?sharaa|assad|deraa|daraa|hassake|hasakah|hassakah|qamishli|idlib|lattaquie|latakia|tartous|homs|quneitra|kuneitra|soueida|suwayda|sweida|raqqa
IQ|Irak|8|33|43.7|irak|irakien\\w*|iraq|iraqi|iraqis|bagdad|baghdad|kataebhezbollah|kerbala|karbala|erbil|irbil|mossoul|mosul|bassora|basra|kirkouk|kirkuk|najaf|diyala|souleimaniye|hachd|hashd|forces de mobilisation populaire|popular mobili[sz]ation
YE|Yémen|8|15.9|47.6|yemen\\w*|sanaa|houthi\\w*|aden|hodeida\\w*|hudaydah|taiz|taizz|taez|marib|saada
SA|Arabie saoudite|8|24|45|arabie saoudite|saoudien\\w*|saudi|saudis|saudi arabia|riyad|riyadh|ben salmane|bin salman|djeddah|jeddah
AE|Émirats arabes unis|8|23.9|54.3|emirats|emirati\\w*|uae|abou dhabi|abu dhabi|dubai
QA|Qatar|8|25.3|51.2|qatar\\w*|doha
KW|Koweït|8|29.3|47.6|koweit\\w*|kuwait\\w*|koweitien\\w*
BH|Bahreïn|8|26|50.5|bahrein\\w*|bahrain\\w*|manama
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
RU|Russie|10|58|60|russie|russe|russes|russia|russian|russians|moscou|moscow|kremlin|poutine|putin|lavrov|wagner|africa corps|koursk|kursk|belgorod|briansk|bryansk|lgov|voronej|voronezh|tatarstan|kamtchatka|kamchatka|saint-petersbourg|krasnodar|novorossi\\w*|ekaterinbourg
UA|Ukraine|10|48.8|31.5|ukrain\\w*|kiev|kyiv|zelensky\\w*|zelenskiy|donbas\\w*|donetsk|kharki\\w*|odessa|zaporij\\w*|zaporizh\\w*|crimee|crimea\\w*|zapor\\w+|kherson|soumy|sumy|barvink\\w*|pokrovsk\\w*|gulyaipil|houliaipole|huliaipole|dnipro\\w*|mykolaiv|lviv|poltava|chernihiv|tchernihiv|kramatorsk|louhansk|lougansk|luhansk|lpr|dpr|rpd|rpl|oleksandri\\w*|izioum|izyum|marioupol|mariupol|krementch\\w*|kryvyi rih|khortytsia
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
CY|Chypre|9|35.1|33.2|chypre|chypriotes?|cyprus|cypriots?|nicosie|nicosia
LT|Lituanie|9|55.3|23.9|lituani\\w*|lithuania\\w*|vilnius
CR|Costa Rica|17|9.9|-84.2|costa rica\\w*|costaricain\\w*
UY|Uruguay|18|-32.9|-56|uruguay\\w*|montevideo
AF|Afghanistan|11|33.8|66|afghan\\w*|kaboul|kabul|taliban\\w*
IN|Inde|12|22.8|79.6|inde|indien|indienne|indiens|indiennes|india|indian|indians|newdelhi|delhi|modi|mumbai|cachemire|kashmir|gurez|srinagar|jammu|manipur
PK|Pakistan|12|29.9|69.3|pakistan\\w*|islamabad|karachi|lahore|balochistan|baloutchistan|mastung|khyber|pakhtunkhwa|waziristan|quetta|peshawar|rawalpindi|gilgit|azad cachemire
BD|Bangladesh|12|23.8|90.2|banglades\\w*|dhaka|dacca|banglad\\w*|gopalganj|tungipara|hasina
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
US|États-Unis|16|39.5|-98.5|etats-unis|americain\\w*|united states|usa|washington|maison blanche|white house|trump|pentagon\\w*|marco rubio|jd vance|americano-\\w+|amerique(?! (?:latine|du sud|centrale|du nord|hispanique|noire))
CA|Canada|16|56.5|-101|canad\\w*|ottawa|mark carney
MX|Mexique|16|23.9|-102.3|mexi\\w*|sheinbaum|michoacan|sinaloa|culiacan|jalisco|tamaulipas|cancun
CU|Cuba|17|21.6|-79|cuba\\w*|la havane|havana|raul castro|diaz-canel|matanzas
HT|Haïti|17|18.9|-72.7|haiti\\w*|port-au-prince
PA|Panama|17|8.5|-80.1|panam\\w*
GT|Guatemala|17|15.7|-90.4|guatemal\\w*
HN|Honduras|17|14.8|-86.6|hondur\\w*
NI|Nicaragua|17|12.8|-85|nicaragu\\w*
SV|Salvador|17|13.7|-88.9|el salvador|salvadorien\\w*|bukele|(?:le|au|du) salvador
DO|République dominicaine|17|18.9|-70.5|republiquedominicaine
BR|Brésil|18|-10.8|-53|bresil\\w*|brazil\\w*|brasilia|lula
AR|Argentine|18|-35.4|-65.2|argentin\\w*|buenos aires|milei
CO|Colombie|18|3.9|-73.1|colombie\\w*|colombia\\w*|bogota|la guajira|cucuta|de la espriella|catatumbo|arauca|puerto gaitan|villavicencio|clan del golfo|conquistadores de la sierra
VE|Venezuela|18|7.1|-66.2|venezuel\\w*|caracas|maduro
PE|Pérou|18|-9.2|-74.4|perou|peruvien\\w*|peru|peruvian\\w*
CL|Chili|18|-35.7|-71.4|chili|chilien\\w*|chile|chilean\\w*
EC|Équateur|18|-1.4|-78.8|equateur|equatorien\\w*|ecuador\\w*|quito
BO|Bolivie|18|-16.7|-64.7|bolivi\\w*
GY|Guyana|18|4.8|-58.9|guyana\\w*`;
  const PAYS = {}, LISTE_PAYS = [];
  PAYS_TABLE.trim().split('\n').forEach(l => {
    const [code, nom, zone, lat, lng, ...formes] = l.split('|');
    const p = { code, nom, zone: +zone, lat: +lat, lng: +lng, re: mots(formes.join('|')), formes: formes.join(' ') };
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
    [1, 'Sahel et Afrique de l’Ouest francophone', 'Sahel, Afrique de l’Ouest francophone'], [2, 'Afrique de l’Ouest anglophone', 'Afrique de l’Ouest anglophone'],
    [3, 'Afrique centrale', 'Afrique centrale'], [4, 'Afrique des Grands Lacs', 'Grands Lacs'], [5, 'Corne de l’Afrique et Afrique de l’Est', 'Corne de l’Afrique'],
    [6, 'Afrique australe', 'Afrique australe'], [7, 'Maghreb et Égypte', 'Maghreb et Égypte'], [8, 'Moyen-Orient', 'Moyen-Orient'],
    [9, 'Europe occidentale et centrale', 'Europe occidentale'], [10, 'Europe orientale, Balkans et Caucase', 'Europe orientale'], [11, 'Asie centrale', 'Asie centrale'],
    [12, 'Asie du Sud', 'Asie du Sud'], [13, 'Asie du Sud-Est', 'Asie du Sud-Est'], [14, 'Extrême-Orient', 'Extrême-Orient'],
    [15, 'Océanie et Pacifique', 'Océanie'], [16, 'Amérique du Nord', 'Amérique du Nord'], [17, 'Amérique centrale et Caraïbes', 'Amérique centrale'], [18, 'Amérique du Sud', 'Amérique du Sud']
  ].map(([id, label, court]) => ({ id, label, court }));
  const ZONE = {}; ZONES.forEach(z => ZONE[z.id] = z);

  /* ---------- THÉMATIQUES (12 codes de la méthode SEMDE) ---------- */
  const THEMES = [
    ['S', 'Sécurité et défense', "attaqu\\w*|attack\\w*|attentat\\w*|embuscade\\w*|ambush\\w*|frappe\\w*|airstrike\\w*|strikes?|missile\\w*|roquette\\w*|rocket\\w*|drones?|bombard\\w*|bombing\\w*|shelling|raids?|offensive\\w*|combat\\w*|fighting|clash\\w*|affrontement\\w*|armee\\w*|army|armed|military|militaire\\w*|soldat\\w*|soldiers?|troops?|troupes?|terroris\\w*|jihad\\w*|djihad\\w*|insurg\\w*|milices?|militia\\w*|rebel\\w*|rebelle\\w*|guerre|war|warfare|tues?|killed|kills?|enlevement\\w*|kidnap\\w*|abduct\\w*|otages?|hostages?|defense|defence|gendarm\\w*|securitaire\\w*|cessez-le-feu|ceasefire|jnim|gsim|eigs|boko haram|iswap|arme|armes|weapons?|vdp|bir"],
    ['D', 'Diplomatie et alliances', "diplomat\\w*|sommet|summit|ambassad\\w*|embass\\w*|traite|treaty|accord|accords|agreement|negociat\\w*|negotiat\\w*|pourparlers|talks|mediat\\w*|sanctions?|resolution|conseil de securite|security council|cedeao|ecowas|onu|union africaine|african union|otan|nato|brics|partenariat\\w*|partnership\\w*|bilateral\\w*|cooperation|visite officielle|state visit|ministre des affaires etrangeres|foreign minister\\w*|affaires etrangeres|foreign affairs|souverainete|sovereignty|alliance\\w*|ultimatum"],
    ['E', 'Économie et ressources', "econom\\w*|agricol\\w*|agriculture|cereali\\w*|recoltes?|cotonni\\w*|petrol\\w*|oil|crude|brent|opep|opec|gaz|gas|gold|orpaill\\w*|aurifere\\w*|coton|cotton|mine|mines|mining|minier\\w*|miniere\\w*|minerai\\w*|minerals?|uranium|lithium|cobalt|coltan|dette|debt|inflation|budget\\w*|fcfa|franc cfa|cfa|banque|bank|fmi|imf|investiss\\w*|invest\\w*|croissance|growth|pib|gdp|marches? financ\\w*|commerce|trade|tariff\\w*|droits de douane|export\\w*|import|imports|importations?|prix|prices?|carburant\\w*|fuel|bourse|stocks?|entreprises?|company|companies"],
    ['L', 'Logistique et corridors', "corridor\\w*|ports?|portuaire\\w*|fret|freight|shipping|navires?|ships?|vessels?|tankers?|petroliers?|conteneurs?|containers?|douane|douanes|customs|route|routes|autoroute\\w*|rail|railway\\w*|chemin de fer|transport\\w*|transit|pipeline\\w*|oleoduc\\w*|gazoduc\\w*|detroit|strait|canal de suez|suez canal|aeroport\\w*|airport\\w*|blocus|blockade\\w*"],
    ['H', 'Humanitaire et social', "humanitair\\w*|humanitarian|refugi\\w*|refugee\\w*|deplaces|deplacees|displac\\w*|famine|faim|hunger|malnutrition|insecurite alimentaire|food insecurity|food security|securite alimentaire|cholera|ebola|epidemi\\w*|epidemic|outbreak|sante|health|hopita\\w*|hospital\\w*|ecole\\w*|school\\w*|education|migrant\\w*|migration\\w*|aide humanitaire|aid|ocha|unhcr|hcr|unicef|pam|wfp|croix-rouge|red cross|pauvrete|poverty|greve|greves"],
    ['I', 'Information et influence', "desinformation|disinformation|misinformation|propagande|propaganda|fake news|infox|influence\\w*|ingerence\\w*|interference|medias?|journalist\\w*|presse|press freedom|censure|censorship|suspend\\w* .{0,20}(?:rfi|bbc|tv5|voa|media\\w*)|soft power|narratif\\w*|narrative\\w*|reseaux sociaux|social media"],
    ['C', 'Climat et environnement', "climat\\w*|climate|environnement\\w*|environment\\w*|secheresse\\w*|drought\\w*|inondation\\w*|flood\\w*|desertification|deforestation|cop3[0-9]|rechauffement|global warming|biodiversite|biodiversity|cyclone\\w*|seisme\\w*|earthquake\\w*|pluies|canicule|heatwave|pollution"],
    ['N', 'Nucléaire et armes stratégiques', "nucleaire\\w*|nuclear|enrichissement|enrichment|aiea|iaea|ogive\\w*|warhead\\w*|balistique\\w*|ballistic|dissuasion|deterrence|hypersoni\\w*|armes chimiques|chemical weapons?|new start"],
    ['M', 'Maritime', "maritime\\w*|naval\\w*|marine nationale|navy|flotte|fleet|mer rouge|red sea|mer noire|black sea|mer de chine|south china sea|pirate\\w*|piracy|piraterie|ormuz|hormuz|bab el-?mandeb|bab al-?mandab|sous-marin\\w*|submarine\\w*|garde-cotes?|coast guard|peche illegale"],
    ['T', 'Technologie et cyber', "cyber\\w*|numerique\\w*|digital\\w*|semi-conducteurs?|semiconductor\\w*|chips?|satellite\\w*|intelligence artificielle|artificial intelligence|piratage informatique|hack\\w*|starlink|fibre optique|telecom\\w*|data cent\\w*|5g"],
    ['P', 'Politique interne et gouvernance', "election\\w*|electoral\\w*|scrutin|vote|votes|voters?|ballot|referendum|transition|gouvernement|government|constitution\\w*|manifestation\\w*|manifestants?|protest\\w*|opposition|opposant\\w*|president|presidente|presidential|presidentielle\\w*|premier ministre|prime minister|remaniement|cabinet|reshuffle|parlement\\w*|parliament\\w*|assemblee|senat|senate|senator|depute\\w*|coup d'etat|putsch\\w*|coup|conseil des ministres|gouverneur|governor|junte|junta|party|parti politique"],
    ['J', 'Justice et droit international', "cpi|icc|cour penale|criminal court|justice|judiciaire\\w*|proces|trial|tribunal|court|courts|juge|judge|enquete judiciaire|crimes? de guerre|war crimes?|condamne\\w*|sentenced|convicted|mandat d'arret|arrest warrant|poursuites|prosecut\\w*|inculp\\w*|charged|genocide|detention|prison\\w*|libere\\w*|corruption|efcc|droits de l'homme|droits humains|human rights"]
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
    { id: 'A1', nom: 'Sahel et Afrique de l’Ouest francophone', zones: [1], themes: 'S, P, D, I, J' },
    { id: 'A2', nom: 'Afrique de l’Ouest anglophone', zones: [2], themes: 'L, E, S, M' },
    { id: 'A3', nom: 'Afrique centrale et orientale', zones: [3, 4, 5], themes: 'S, D, E, H, M' },
    { id: 'A4', nom: 'Maghreb et Égypte', zones: [7], themes: 'D, E, L, I, M' },
    { id: 'A5', nom: 'Moyen-Orient', zones: [8], themes: 'D, E, I, N, S' },
    { id: 'A6', nom: 'Reste du monde', zones: [6, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], themes: 'D, E, I, J, T' }
  ];
  const deskDeZone = z => (DESKS.find(d => d.zones.includes(z)) || {}).id || null;

  /* ---------- ORIGINE DES MÉDIAS ---------- */
  const BLOCS = {
    bf: 'Burkina Faso', sahel: 'Reste du Sahel', afrique: 'Reste de l’Afrique', france: 'France', occident: 'Autres pays occidentaux',
    moyen_orient: 'Moyen-Orient', russie: 'Russie', chine: 'Chine', turquie: 'Turquie', asie: 'Reste de l’Asie', international: 'ONU, organisations internationales et ONG', amerique: 'Amérique latine et Caraïbes', ukraine: 'Ukraine' };

  /* ---------- CONFLITS SUIVIS ----------
     « coeur » : le terme suffit à lui seul. « si » : combinaison de pays et de thème. « terre » : les pays où il se déroule. */
  const AES = ['BF', 'ML', 'NE'];
  const a = (p, ...codes) => codes.some(c => p.includes(c));
  // Au Sahel, le titre doit nommer un enjeu de sécurité ou de politique étrangère : une cérémonie locale n'en est pas un.
  const ENJEU_AES = mots("armee|armees|fama|fds|vdp|bir|forces armees|forces de defense|forces combattantes|force unifiee|terroris\\w*|jihad\\w*|djihad\\w*|attaque\\w*|embuscade\\w*|frappes?|drones?|otages?|enleve\\w*|enlevement\\w*|securitaire|insecurite|combats?|blocus|militaires?|soldats?|hommes armes|groupes? armes?|engin explosif|confederation|confederal\\w*|diploma\\w*|affaires etrangeres|cedeao|ecowas|souverainete|sanctions?|coup d'etat|putsch|desinformation|ingerence|expuls\\w*|frontiere\\w*|deplaces internes|army|military|troops|soldiers?|airstrikes?|strikes?|attack\\w*|kidnap\\w*|hostages?|insurg\\w*|gunmen|junta|coup|border|expel\\w*|refugees");
  const ENJEU_EXTERIEUR = mots("sommet|summit|cooperation|partenariat|accords?|agreement|ambassad\\w*|embassy|visite|visit|audience|securite|security|aide|aid|ports?|corridor|mines?|or|gold|uranium|refugies");
  const NORD_NIGERIA = mots("borno|yobe|adamawa|zamfara|sokoto|kebbi|katsina|kaduna|nord du nigeria|nord-ouest du nigeria|nord-est du nigeria|northern nigeria|north-?east|north-?west|extreme-nord|far north");
  const ENJEU_NIGERIA = mots("terroris\\w*|jihad\\w*|djihad\\w*|insurg\\w*|bandits?|banditry|gunmen|troops|soldiers?|militaires?|soldats?|armee|airstrikes?|kidnap\\w*|enleve\\w*|enlevement\\w*|hommes armes|ambush\\w*|embuscade\\w*|attaques?|attack\\w*|tuent|tues|kill\\w*");
  const CONFLITS = [
    { id: 'c_aes', region: 'af', terre: ['BF', 'ML', 'NE'], nom: 'Sahel : terrorisme dans l’espace AES', court: 'Sahel', lat: 14.5, lng: -1, depuis: 2012,
      coeur: mots("sahel|sahelien\\w*|sahelian\\w*|jnim|gsim|eigs|isgs|aqmi|aqim|liptako\\w*|alliance des etats du sahel|alliance of sahel states|aes|africa corps|azawad\\w*|fama|vdp"),
      si: (p, th, T) => a(p, ...AES) && (present(T, ENJEU_AES) || (p.length > 1 && present(T, ENJEU_EXTERIEUR))) },
    { id: 'c_iran_il', region: 'mo', terre: ['IR', 'IL'], nom: 'Iran et Israël', court: 'Iran et Israël', lat: 32.4, lng: 53, depuis: 1979,
      coeur: mots("ormuz|hormuz|natanz|fordo|fordow|pasdaran|irgc|gardiens de la revolution|revolutionary guards?"),
      si: (p, th) => a(p, 'IR') && 'SDNELMI'.includes(th) },
    { id: 'c_ukr', region: 'x', terre: ['UA'], nom: 'Ukraine et Russie', court: 'Ukraine et Russie', lat: 48.6, lng: 34.5, depuis: 2014,
      coeur: mots("donbas\\w*|donetsk|zaporij\\w*|zaporizh\\w*|crimee|zelensky\\w*|zelenskiy|guerre en ukraine|war in ukraine|ukraine war"),
      si: (p, th) => a(p, 'UA') || (a(p, 'RU') && 'SN'.includes(th) && !a(p, ...AES, 'CF', 'SD', 'LY', 'SY', 'IR', 'KP')) },
    { id: 'c_gaza', region: 'mo', terre: ['PS', 'LB', 'IL'], nom: 'Israël et Hamas : Gaza et Liban', court: 'Gaza et Liban', lat: 31.6, lng: 34.6, depuis: 2023,
      coeur: mots("gaza|gazaoui\\w*|hamas|cisjordanie|west bank|rafah|hezbollah|khan younis|khan younes|unrwa"),
      si: (p, th) => a(p, 'PS') || (a(p, 'LB') && a(p, 'IL')) || (a(p, 'IL') && th === 'S' && !a(p, 'IR', 'SY', 'YE')) },
    { id: 'c_sdn', region: 'af', terre: ['SD'], nom: 'Soudan : guerre civile et Darfour', court: 'Soudan et Darfour', lat: 15.3, lng: 30.5, depuis: 2023,
      coeur: mots("darfour|darfur|el-?\\s?fasher|kordofan|burhan|hemedti|hemeti|khartoum|port-soudan|port sudan"),
      si: p => a(p, 'SD') },
    { id: 'c_cod', region: 'af', terre: ['CD'], nom: 'Est de la RDC (M23, Rwanda)', court: 'Est de la RDC', lat: -1.7, lng: 28.8, depuis: 2021,
      coeur: mots("m23|afc/m23|kivu|nord-kivu|sud-kivu|north kivu|south kivu|goma|bukavu|uvira|walikale|masisi|ituri|fardc|wazalendo"),
      si: p => a(p, 'CD') && a(p, 'RW') },
    { id: 'c_yem', region: 'mo', terre: ['YE'], nom: 'Yémen : Houthis et mer Rouge', court: 'Yémen et mer Rouge', lat: 15.4, lng: 44.2, depuis: 2014,
      coeur: mots("houthi\\w*|mer rouge|red sea|bab el-?mandeb|bab al-?mandab|hodeida\\w*|hudaydah|ras isa"),
      si: p => a(p, 'YE') },
    { id: 'c_syr', region: 'mo', terre: ['SY'], nom: 'Syrie : l’après-Assad', court: 'Syrie', lat: 35, lng: 38.5, depuis: 2011,
      coeur: mots("al-?charaa|al-?sharaa|idleb|idlib|rojava|forces democratiques syriennes|syrian democratic forces"),
      si: p => a(p, 'SY') },
    { id: 'c_tai', region: 'x', terre: ['TW'], nom: 'Taïwan et Chine', court: 'Taïwan', lat: 23.7, lng: 121, depuis: 1949,
      coeur: mots("detroit de taiwan|taiwan strait|lai ching-te"),
      si: (p, th) => a(p, 'TW') && (a(p, 'CN') || 'SDNMTI'.includes(th)) },
    { id: 'c_kor', region: 'x', terre: ['KP', 'KR'], nom: 'Péninsule coréenne : axe Russie et Corée du Nord', court: 'Corées', lat: 38.6, lng: 127.3, depuis: 1953,
      coeur: mots("coreedunord|pyongyang|kim jong"),
      si: (p, th) => a(p, 'KP') || (a(p, 'KR') && 'SN'.includes(th)) },
    /* Ajoutés le 31/12/2026, à la demande de Rachad : la Corne de l'Afrique n'avait pas de place, et 97 faits graves sur Cuba en une semaine non plus. */
    { id: 'c_tch', compte: '2027-01-01', region: 'af', terre: ['TD', 'NG', 'CM', 'NE'], nom: 'Bassin du lac Tchad : Boko Haram et État islamique', court: 'Lac Tchad', lat: 12.9, lng: 14.2, depuis: 2009,
      coeur: mots("boko haram|iswap|eiao|lac tchad|lake chad|maiduguri|sambisa|mnjtf|force multinationale mixte|lakurawa|ansaru|kolofata"),
      si: (p, th, T) => th === 'S' && a(p, 'NG', 'CM', 'TD', 'NE') && present(T, NORD_NIGERIA) && present(T, ENJEU_NIGERIA) },
    { id: 'c_eth', compte: '2027-01-01', region: 'af', terre: ['ET', 'ER'], nom: 'Corne de l’Afrique : Éthiopie, Érythrée et Tigré', court: 'Éthiopie et Tigré', lat: 11.6, lng: 39.4, depuis: 2020,
      coeur: mots("tigray\\w*|tigreen\\w*|tigrayen\\w*|tplf|abiy ahmed|mekele|mekelle|benishangul\\w*"),
      si: (p, th) => a(p, 'ET', 'ER') && !a(p, ...AES) && 'SDNHP'.includes(th) },
    { id: 'c_som', compte: '2027-01-01', region: 'af', terre: ['SO'], nom: 'Somalie : Al-Shabaab et Somaliland', court: 'Somalie', lat: 4.6, lng: 45.9, depuis: 2006,
      coeur: mots("shebabs?|chebabs?|al-?\\s?shabaab|somaliland|puntland|jubaland|mogadiscio|mogadishu|aussom"),
      si: (p, th) => a(p, 'SO') && 'SDNMHPE'.includes(th) },
    { id: 'c_ssd', compte: '2027-01-01', region: 'af', terre: ['SS'], nom: 'Soudan du Sud : une paix menacée', court: 'Soudan du Sud', lat: 7.5, lng: 30.6, depuis: 2013,
      coeur: mots("salva kiir|riek machar|jonglei|warrap|malakal|minuss|unmiss"),
      si: (p, th) => a(p, 'SS') && 'SDPH'.includes(th) },
    { id: 'c_moz', compte: '2027-01-01', region: 'af', terre: ['MZ'], nom: 'Mozambique : Cabo Delgado', court: 'Mozambique', lat: -12.6, lng: 39.6, depuis: 2017,
      coeur: mots("cabo delgado|mocimboa\\w*|macomia"),
      si: (p, th) => a(p, 'MZ') && 'SH'.includes(th) },
    { id: 'c_pak', compte: '2027-01-01', region: 'x', terre: ['PK', 'AF'], nom: 'Pakistan et Afghanistan', court: 'Pakistan', lat: 33, lng: 69.6, depuis: 2007,
      coeur: mots("ttp|tehreek-e-taliban|tehrik-i-taliban|khyber|balochistan|baloutchistan|waziristan|durand line|ligne durand|torkham"),
      si: (p, th) => a(p, 'PK') && 'SN'.includes(th) || a(p, 'AF') && 'SDN'.includes(th) },
    { id: 'c_cub', compte: '2027-01-01', region: 'x', terre: ['CU'], nom: 'Cuba et États-Unis', court: 'Cuba', lat: 21.8, lng: -78.8, depuis: 1959,
      coeur: mots("la havane|guantanamo|diaz-canel"),
      si: (p, th) => a(p, 'CU') && (a(p, 'US') || 'SDNEHPM'.includes(th)) }
  ];
  const REGIONS = [['af', 'Afrique'], ['mo', 'Moyen-Orient'], ['x', 'Europe, Asie et Amériques']];
  const CONFLIT = {}; CONFLITS.forEach(c => CONFLIT[c.id] = c);

  /* ---------- NOUVEAUX FOYERS ----------
     Une guerre n'attend pas que quelqu'un l'ajoute à la liste ci-dessus : quand les violences d'un pays hors liste passent un seuil,
     l'agent le suit de lui-même sous le numéro « n_ » + code du pays. Le site l'affiche aussitôt, avec ses dépêches et sa carte ;
     la tâche des dossiers rédige ensuite son analyse. Sans nouveau passage du seuil, il quitte la liste après trente jours. */
  const FOYER = /^n_([A-Z]{2})$/, SUIVI_FOYER = 30 * 864e5;
  const ACCIDENT = mots("inondations?|floods?|flooding|avalanches?|glissements? de terrain|landslides?|mudslides?|seismes?|earthquakes?|cyclones?|ouragans?|hurricanes?|typhons?|typhoons?|tempetes?|storms?|intemperies|el nino|incendies?|wildfires?|naufrages?|chavir\\w*|capsiz\\w*|accidents?|crash\\w*|mines? (?:illegales?|de charbon|d'or)|coal mine|illegal mine|cholera|ebola|epidemie|supporters?|stade|stadium");
  // Un titre qui dit l'attaque reste compté : « Gunmen storm a village » n'est pas une tempête, ni l'attaque d'une mine d'or un accident.
  const ASSAUT = / (?:gunmen|hommes armes|(?:attaques?|attacks?|assauts?|raids?) (?:contre|sur|on|at)) /, EXPLOSION = / (?:explosions?|blasts?) /;
  const fortuit = T => (present(T, ACCIDENT) && !ASSAUT.test(T)) || (EXPLOSION.test(T) && !/ bomb/.test(T) && ![ARMES, FORCES, SUBIE].some(m => present(T, m)));
  function suivre(liste) {
    for (const f of Array.isArray(liste) ? liste : []) {
      const m = f && FOYER.exec(f.id), p = m && PAYS[m[1]]; if (!p || CONFLIT[f.id] || !/^\d{4}-\d{2}-\d{2}$/.test(f.d || '')) continue;
      const c = { id: f.id, region: 'n', nom: p.nom, court: p.nom, lat: p.lat, lng: p.lng, depuis: +f.d.slice(0, 4), foyer: f.d, compte: jourDe(Date.parse(f.d) + 8 * 864e5), terre: [m[1]], coeur: /(?!)/g, si: (l, th) => l.includes(m[1]) && 'SDNHP'.includes(th) };
      CONFLITS.push(c); CONFLIT[c.id] = c;
    }
  }
  /* Seuil : au moins cinq faits de violence distincts en sept jours, rapportés par cinq médias, ou trois faits que quinze médias rapportent. Le pays est celui où le fait se passe :
     le lieu écrit dans le titre passe d'abord ; sans lieu clair, un titre qui cite une puissance habituée à frapper loin de chez elle n'est pas compté. Un pays où se déroule déjà un conflit de la liste n'y entre pas deux fois. */
  const FRAPPENT_LOIN = ['US', 'RU', 'IL', 'FR', 'GB', 'CN', 'TR'];
  function foyers(items, avant, maintenant, S = {}) {
    const par = {}, garde = {};
    items.forEach(it => {
      if (it.c.some(c => !FOYER.test(c)) || !(it.g >= 3) || !['attaque', 'operation', 'prise'].includes(it.y) || maintenant - Date.parse(it.d) > 7 * 864e5) return;
      const T = norm(it.t) + ' ' + norm(it.f || ''); if (fortuit(T)) return;
      const p = cible(T, it.p) || (it.p.some(c => FRAPPENT_LOIN.includes(c)) ? '' : it.p[0]); if (!p || FRAPPENT_LOIN.includes(p) || CONFLITS.some(c => !c.foyer && c.terre.includes(p))) return;
      const F = par[p] || (par[p] = { k: new Set(), s: new Set(), d: it.d }); if (!((S[it.s] || {}).etranger && !(it.n > 1))) F.k.add(it.k || it.id); F.s.add(it.s); if (it.d < F.d) F.d = it.d;
    });
    (Array.isArray(avant) ? avant : []).forEach(f => { if (f && FOYER.test(f.id) && maintenant - Date.parse(f.v) < SUIVI_FOYER) garde[f.id] = f; });
    const jour = new Date(maintenant).toISOString().slice(0, 10);
    Object.entries(par).forEach(([p, F]) => {
      const id = 'n_' + p; if (!PAYS[p] || !(F.k.size >= 5 && F.s.size >= 5 || F.k.size >= 3 && F.s.size >= 15)) return;
      garde[id] = { id, d: (garde[id] || {}).d || F.d.slice(0, 10), v: jour, faits: F.k.size, medias: F.s.size };
    });
    return Object.values(garde).filter(f => PAYS[f.id.slice(2)] && !CONFLITS.some(c => !c.foyer && c.terre.includes(f.id.slice(2)))).sort((x, y) => (x.d < y.d ? 1 : -1));
  }
  /* Ce qui bouge le plus en ce moment : la tâche des dossiers s'en sert pour rafraîchir d'abord ces analyses-là. */
  function mouvement(items, maintenant) {
    const o = {}; items.forEach(it => { if (it.g >= 3 && maintenant - Date.parse(it.d) < 3 * 864e5) it.c.forEach(c => (o[c] = o[c] || new Set()).add(it.k || it.id)); });
    return Object.fromEntries(Object.entries(o).map(([c, s]) => [c, s.size]).sort((x, y) => y[1] - x[1]));
  }

  /* ---------- ÉVÉNEMENTS (servent aux alertes) ---------- */
  const HORS_SUJET = mots("football\\w*|foot|secret story|reality (?:tv|show)|(?:emissions?|candidate?s?|finalistes?|vedettes?|stars?) (?:de |d'une )?tele-?\\s?realite|volley\\S*|handball\\w*|tournoi\\w*|tournament\\w*|championnat\\w*|frappe(?:nt)? fort|\\S+eme but|buts? contre|d1|d2|leopards|faso loto|loto|lonab|pmu'?b|tirage|faire-part|remerciements|necrologi\\w*|obituary|avis de recrutement|appel d'offres|avis d'appel|vente aux encheres|footballeur\\w*|coupe du monde|world cup|coupe d'afrique|afcon|can 20\\d\\d|fifa|caf|uefa|premier league|ligue 1|ligue 2|la liga|serie a|bundesliga|champions league|ligue des champions|europa league|matchs?|matches|buteur|striker|midfielder|goalkeeper|winger|hat-trick|entraineur|head coach|transfer window|mercato|olympi\\w*|athletisme|basket\\w*|nba|tennis|grand slam|cricket|t20|rugby|golf|cyclisme|cycling|tour du faso|boxing|boxe|formula 1|formula one|grand prix|marathon|super eagles|black stars|etalons|lions de la teranga|elephants de cote|manchester united|manchester city|chelsea|liverpool fc|tottenham|real madrid|fc barcelon\\w*|psg|juventus|ballon d'or|horoscope|la recette en|recettes? de cuisine|recettes? maison|recette pour|recipe\\w*|celebrity|celebrities|nollywood|hollywood|bollywood|box office|netflix|grammy\\w*|concert|album|singer|rapper|actress|actor|chanteur|chanteuse|miss univers\\w*|miss world|fashion|lottery|loterie|jeux video|wedding|mariage de");
  // « Arsenal », avec sa majuscule, est le club de Londres ; « arsenal » désigne l'armement.
  // Le Sabre national de lutte (Kokowa) parle de combats et d'arènes, sauf si un drame s'y produit.
  const horsSujet = (titre, T) => present(T, HORS_SUJET) || (/ (?:kokowa|sabre national) /.test(T) && !/ (?:tue\w*|morts?|terroriste\w*|blesses?) /.test(T)) || (/\bArsenal\b/.test(titre || '') && !/missile|nuclea|nuclear|rocket|roquette|weapon|militar|armement|drone/.test(T));
  const ANALYSE = mots("analyse|analysis|decryptage|retrospective|chronique|editorial|edito|tribune|entretien|interview|podcast|revue de presse|press review|que retenir|comprendre|pourquoi|why|how|comment|portrait|grand angle|debat|opinion|point de vue|billet|explained|explainer|timeline|a look back|histoire|history|anniversaire|anniversary|commemor\\w*|hommage|tribute|en images|in pictures|book review|quiz|fact-?\\s?check|ce que l'on sait|what we know|fausses? (?:video|image|information|photo)s?|fake|infox|intox|bilan de l'annee|year in review|dossier|lecon|lecons|lessons?|(?:un|deux|trois|quatre|cinq|dix|\\d+) ans? apres|(?:one|two|three|four|five|ten|\\d+) years? (?:after|on|later)");
  const INCERTAIN = mots("pourrai\\w*|could|may|might|risk of|risque de|risks?|menace de|threaten\\w*|fears?|craint|craintes?|exercice\\w*|exercise|drill|drills|simulation|plaide|appelle a|calls? for|urges?|warns?|avertit|previent|prevent|eviter|projet de|sida|vih|hiv|aids|d'ici (?:a )?20\\d\\d|by 20\\d\\d");
  const TREVE = "(?:cessez-le-feu|ceasefire|cease-fire|treve|truce|accords? de paix|peace (?:deal|agreement|accord)|traite de paix|peace treaty)";
  const VICTIMES = "civils?|soldats?|militaires?|gendarmes?|policiers?|vdp|volontaires?|villageois|otages?|civilians?|soldiers?|villagers?|troops|police officers?";
  const COMBATTANTS = "terroristes?|terrorists?|jihadistes?|djihadistes?|jihadists?|combattants?|assaillants?|insurges|insurgents?|militants?|bandits?|fighters?|rebelles?|rebels?|jnim|gsim|eigs|iswap|boko haram|al-?shabaab|groupes? armes?";
  const NOMBRES = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, 'dix-sept': 17, 'dix-huit': 18, 'dix-neuf': 19, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, dizaine: 10, douzaine: 12, quinzaine: 15, vingtaine: 20, trentaine: 30, cinquantaine: 50, centaine: 100, dizaines: 20, centaines: 200, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, dozens: 20, scores: 20, hundreds: 200 };
  // De « vingt et un » à « soixante-neuf », et leurs équivalents anglais.
  for (const [l, un, e] of [['vingt trente quarante cinquante soixante', ' et un', 'deux trois quatre cinq six sept huit neuf'], ['twenty thirty forty fifty sixty', '-one', 'two three four five six seven eight nine']])
    for (const x of l.split(' ')) { NOMBRES[x + un] = NOMBRES[x] + 1; e.split(' ').forEach((u, k) => NOMBRES[x + '-' + u] = NOMBRES[x] + k + 2); }
  const LETTRES = Object.keys(NOMBRES).sort((x, y) => y.length - x.length).join('|');   // les plus longs d'abord, sinon « dix-sept » se lirait « dix »
  const N = '(\\d{1,4}|' + LETTRES + ')';
  const NB = '(?:\\d{1,4}|' + LETTRES + ')';
  // Ces mots servent aussi à parler d'inondations ou de « combats justes » : seuls, ils ne valent que si une force armée ou des morts les accompagnent.
  const FRAPPENT = mots("frappent"), FRAPPE = mots("frappe"), CIBLES = / (?:villages?|villageois|civils?|base|camp|convois?|troupes?|frappes?) /g, ATTAQUE_FAIBLE = mots("(?<!s')attaquent"), COMBATS = mots("combats|fighting(?! for)"), COMBATS_LIEU = mots("(?:violents?|intenses?|nouveaux|recents|reprise des|poursuite des|intensification des) combats|combats (?:violents|intenses|signales|en cours|se poursuivent|font rage|opposent|a|au|aux|dans (?:la region|le|les environs)|pres|autour|entre)|(?:heavy|fierce|intense|renewed) fighting|fighting (?:erupts|rages|continues|near|between|in)");
  const FORCES = mots("groupes? armes?|m23|rsf|fsr|houthis?|hezbollah|hamas|wagner|africa corps|fama|fds|fardc|frn|forces|wazalendo|adf|al-?qaida|al-?qaeda|etat islamique|islamic state|daech|daesh|touaregs?|fla|azawad|russes|ukrainiens|israeliens|gangs?|separatistes?|separatists?|independantistes?|assaillants?|insurges|insurgents?");
  const ENGINS = "(?:drones?|missiles?|roquettes?|rockets?|obus|projectiles?)";
  const MANQUES = "(?:\\S+-)?(?:us|u s|american|israeli?|israel|iranian?|iran|russian|ukrainian|saudi|turkish|pakistani|indian|houthi|rsf) (?:air |joint |military |retaliatory )?strikes?|(?:air|retaliatory|deadly) strikes?|strikes? against|(?:tues?|tuees?|killed|dies|dead) (?:\\S+ ){0,3}?(?:in|by) (?:\\S+ ){0,3}?strikes?"
    + "|(?:hit|struck|targeted|damaged) by (?:\\S+ ){0,3}?(?:" + ENGINS + "|strikes?)|" + ENGINS + " (?:\\S+ ){0,2}?(?:hits?|strikes?|struck|slams?|frappe|frappent|touchent|s'abattent)|(?:touchee?s?|visee?s?|frappee?s?) par (?:\\S+ ){0,3}?(?:" + ENGINS + "|frappes?|tirs)"
    + "|tirs? (?:de |d')(?:\\S+ )?" + ENGINS + "|missile (?:attack|barrage|fire|debris)|(?:larg\\w*|drop\\w*) (?:\\S+ ){0,7}?bomb(?:e|es|s)?|(?:lance\\w*|launch\\w*|nouvelle|vaste|massive) (?:\\S+ ){0,3}?offensives?(?! (?:diplomatique|de charme|commerciale|mediatique|charm|diplomatic|economique))";
  const CIEL = "(?:ferme(?:nt)?|closes?|closed|shuts?|closing) (?:\\S+ ){0,3}?(?:espaces? aeriens?|airspace)|(?:espaces? aeriens?|airspace) (?:\\S+ ){0,2}?(?:fermee?s?|closed|shut)";
  const TYPES = [
    ['coup', 'Coup de force ou complot signalé', 5, "mutin(?:s|ent|es|ees?)|(?:president|chef de l'etat|general|capitaine|gouvernement) (?:\\S+ ){0,4}?(?:renverse|arrete|destitue|detenu|sequestre) par (?:des|les|l'|un groupe de) ?(?:armee|militaires|soldats|officiers|mutins)|(?:arret\\w*|arrestations?|interpell\\w*) (?:\\S+ ){0,6}?(?:complots?|putsch|destabilisation)|(?:president|general|capitaine|chef de l'etat|premier ministre) (?:\\S+ ){0,5}?tentative d'assassinat|coup d'etat|coups d'etat|putsch|putschs|coup attempt|attempted coup|military takeover|mutinerie\\w*|mutiny|foiled coup|(?:tentatives? de destabilisation|complots?|coup|plot) (?:\\S+ ){0,3}?(?:dejouee?s?|foiled|thwarted)|(?:dejoue\\w*|foils?|foiled|thwarts?) (?:\\S+ ){0,3}?(?:tentatives? de destabilisation|complots?|coup|plot)"],
    ['prise', 'Changement de contrôle d’une localité', 4, "s'empare\\w*|(?:" + COMBATTANTS + "|hommes armes|gunmen|m23|rsf|fsr|fla|etat islamique|islamic state|al-?\\s?qa\\w+) (?:\\S+ )?(?:prend|prennent|seizes?|captures?|captured) (?!part|en|acte|contact|position|des|de|d'|le large|la parole|la fuite|soin|pour|as|control|\\d)\\S+|(?:armees?|army|fama|fds|fardc|forces armees|forces de defense|forces combattantes|soldats|troops|vdp) (?:\\S+ )?(?:reprend|reprennent|retakes?|retook) (?!part|en|des|du|de|contact|la parole|le travail|les cours|le chemin|la route)\\S+|(?:revendique\\w*|annonce\\w*) la prise (?:de |du |d')\\S+|prises? par (?:les |des |le )?(?:" + COMBATTANTS + "|hommes armes|gunmen|m23|rsf|fsr|fla|etat islamique|islamic state|al-?\\s?qa\\w+)|tombee?s? aux mains|ville (?:de |d')\\S+ (?:est )?tombee?|reconqu\\w* (?:de |du |d'|des |la |les |l'){0,2}(?:villes?|localites?|villages?|bases?|zones?|territoires?|provinces?)|prend\\w* le controle|prennent le controle|prise de controle|tombe aux mains|repren(?:d\\w*|nent) (?:la ville|le controle|kidal|goma|bukavu)|seizes? control|seized control|captures? (?:the )?(?:town|city|village|base|key)|captured (?:the )?(?:town|city|village|base|key)|falls to (?:the )?(?:m23|rebels?|jihad\\w*|rsf|russia\\w*|terrorists?|insurgents?)|overruns?|overran|recaptur\\w*"],
    ['nucleaire', 'Nucléaire', 4, "essai nucleaire|nuclear test|frappe nucleaire|nuclear strike|tir de missiles? balistiques?|ballistic missile (?:launch|test)|(?:fires?|launch\\w*|test-?\\s?fires?) (?:\\w+ )?(?:ballistic )?missiles?|tire\\w* (?:\\w+ )?missiles?"],
    ['attaque', 'Attaque ou frappe', 3, MANQUES + "|(?:armee|army|soldats|soldiers|fama|junta|africa corps|wagner|mercenaires|fla|m23|rsf|fsr|etat islamique|islamic state|al-?\\s?qa\\w+|drones?|hommes en armes) (?:(?!that|which|who|qui)\\S+ ){0,3}?(?:tue(?! par)|tuent|kills?|killed|execute[ds]?|executent|massacre[ds]?|massacrent) (?:\\S+ ){0,3}?" + NB + " (?:\\S+ )?(?:" + VICTIMES + "|personnes|habitants|people|mercena\\w*)|(?:" + COMBATTANTS + ") (?:\\S+ ){0,3}?(?:tue(?! par)|tuent|kills?|massacre|massacrent|execute|executent) (?:\\S+ ){0,4}?(?:" + VICTIMES + "|" + NB + "|personnes|habitants|people|officers|farmers|maires?|prefets?|imams?|pretres?|chef de village|enseignants?|journalistes?|commercants?|chauffeurs?|bergers?|eleveurs?|\\w*tokeuse)|(?:" + COMBATTANTS + ") (?:\\S+ ){0,2}?s'attaque(?:nt)? a|tirs? (?:\\S+ ){0,2}?entendus|gunshots? heard|(?<!contre-)(?<!s')attaquee?s?|(?<!counter-?)attack(?:s|ed)?|attentat\\w*|embuscade\\w*|ambush\\w*|massacre\\w*|frappes|(?:une|la|cette|des|de|d'une|par|premiere|double|nouvelle) frappe(?! fort)|frappe (?:aerienne|de drones?|de missiles?|militaire|americaine|israelienne|russe|ukrainienne|francaise|iranienne|chirurgicale|ciblee)|airstrikes?|air strikes?|drone strikes?|missile strikes?|strikes? (?:on|kills?|hits?|near|in)|bombarde\\w*|bombing\\w*|bombed|shelling|suicide bomber|kamikaze|raid|raids|assaut|assault on|gunmen|hommes armes|(?:" + VICTIMES + ") (?:\\S+ ){0,5}?(?:tues?|tuees?|morts|killed|dead|executee?s?|executed)|(?:personnes|habitants|enfants|femmes|people|children|women) (?:\\S+ )?(?:tues|tuees|killed|executes)|(?:tues|tuees|killed) (?:par|by)|assaillants?|accrochages?|saute\\w* sur (?:une? )?(?:mine|engin|ied)|roadside bomb|landmine|tirs? (?:nourris|d'obus|de roquettes?|a l'arme lourde)|(?:heavy )?gunfire|explosion|blast|fusillades?|shootout|gun ?battle|affrontement\\w*|clashes"],
    ['operation', 'Opération militaire', 3, "(?:" + COMBATTANTS + ") (?:\\S+ ){0,2}?(?:tuee?s?|killed)(?= (?:par|by|dans|in|lors|pres|near|au|a) | $)|(?:frappe|frappent|bombarde|bombardent|pilonne\\w*|vise|visent|strikes?|hits?|pounds?) (?:\\S+ ){0,3}?(?:bases?|camps?|positions?|refuges?|sanctuaires?|colonnes?|convois?) (?:\\S+ ){0,2}?(?:" + COMBATTANTS + ")|(?:" + COMBATTANTS + ") (?:\\S+ ){0,3}?(?:neutralis\\w*|elimine\\w*|abattus?|mis hors|eliminated)|(?:neutralis\\w*|elimin\\w*|abat|abattent|abattu|tue|tuent|kills?|killed) (?:\\S+ ){0,4}?(?:" + COMBATTANTS + ")|(?:bases?|camps?|refuges?|positions?|sanctuaires?) (?:\\S+ ){0,3}?(?:detruit\\w*|demantele\\w*|destroyed)|(?:detrui\\w*|demantel\\w*|destroys?|destroyed) (?:\\S+ ){0,3}?(?:bases?|camps?|refuges?|positions?|sanctuaires?) (?:\\S+ ){0,2}?(?:" + COMBATTANTS + ")|(?:abat|abattent|abattu|shoots? down|shot down|downs|downed) (?:\\S+ ){0,3}?(?:drones?|avions?|helicopter\\w*|jets?|aircraft)|drones? (?:\\S+ ){0,2}?(?:abattus?|shot down|downed)"],
    ['otages', 'Prise ou libération d’otages', 3, "(?:" + COMBATTANTS + "|hommes armes|gunmen|m23|rsf|fsr|fla|etat islamique|islamic state|al-?\\s?qa\\w+) (?:\\S+ ){0,3}?enlev\\w*|enlevee? (?:\\S+ ){0,3}?par (?:des |les |le |la |l')?(?:" + COMBATTANTS + "|hommes armes|gunmen|m23|rsf|fsr|fla|etat islamique|islamic state|al-?\\s?qa\\w+)|enlevee? (?:a|au|pres|dans la region|dans le nord|dans le sahel) \\S+|libere\\w* (?:\\S+ ){0,4}?(?:" + COMBATTANTS + ")|enlevement\\w*|enleves|enlevees|kidnap\\w*|abduct\\w*|otages?|hostages?"],
    ['accord', 'Accord ou trêve', 3, "(?:signe\\w*|signs?|signing|conclu\\w*|agree|agrees|agreed|reach\\w*|accept\\w*|annonc\\w*|announc\\w*|declar\\w*|proclam\\w*|exten\\w*|prolong\\w*) (?:\\S+ ){0,6}?" + TREVE + "|" + TREVE + " (?:\\S+ ){0,3}?(?:signee?s?|signed|agreed|reached|announced|annoncee?s?|conclue?s?|takes effect|comes into force|en vigueur|prolongee?s?|extended)"],
    ['rupture', 'Rupture diplomatique ou frontière fermée', 3, CIEL + "|rupture des relations|rompt\\w* (?:ses |les )?relations|severs? (?:diplomatic )?(?:ties|relations)|cuts? (?:diplomatic )?ties|expuls\\w* (?:l'|un |une |des |the )?(?:ambassad\\w*|diplomat\\w*)|expels? \\w* ?(?:ambassador|diplomats?|envoy)|rappelle son ambassadeur|recalls? (?:its |their )?ambassador|se retire de la cedeao|(?<!une )(?<!la )ferme(?:nt|ra|ront)? (?:\\S+ ){0,4}?(?:postes-)?frontieres?|fermer (?:la |sa |ses |les |leurs? )?(?:postes-)?frontieres?|fermeture (?:\\S+ ){0,4}?(?:postes-)?frontieres?|(?:postes-)?frontieres? (?:(?!toujours|reste|restent|encore|une|rouv\\w*)\\S+ ){0,4}?fermee?s?|(?:shuts?|shutting|seals?|sealed|close|closes|closed|closing|closure of)(?! to ) (?:\\S+ ){0,3}?borders?|borders? (?:(?!remains?|still|reopen\\w*)\\S+ ){0,3}?(?:closed|shut|sealed|closure)"],
    ['humanitaire', 'Fait humanitaire ou sanitaire', 2, "famine|cholera|ebola|epidemie|outbreak|etat d'urgence|state of emergency|inondations meurtrieres|deadly floods?|seisme|earthquake|naufrage|shipwreck|capsiz\\w*|deplacement massif|mass displacement"],
    ['sanction', 'Sanction, ultimatum ou blocus', 2, "ultimatum|donne\\w* (?:" + NB + ") (?:heures|jours) (?:\\S+ ){0,6}?(?:partir|quitter|evacuer)|sommen?t? (?:\\S+ ){0,6}?(?:partir|quitter|evacuer)|sanctionne\\w*(?! par \\W*une? )(?! (?:la |le |les |l'|une |un |cette |ce )?(?:fin|cloture|travaux|rencontre|session|atelier|formation|reunion|ceremonie|parcours))|impose\\w* (?:new |de nouvelles |des )?sanctions|nouvelles sanctions|new sanctions|embargo|blocus|blockade|gel des avoirs"]
  ].map(([id, label, poids, re]) => ({ id, label, poids, re: mots(re) }));
  const TYPE = {}; TYPES.forEach(t => TYPE[t.id] = t);
  const RIPOSTE = mots("ripost\\w*|retaliat\\w*|represailles|bombs|sous les bombes");
  // Accident, fait divers ou intempérie : ce sont des morts, pas un événement géopolitique.
  const FAIT_DIVERS = mots("(?:orphelins?|veuves?|familles?|enfants|ayants droit|pupilles) (?:de |des |d'anciens )?(?:soldats|militaires|combattants|vdp|fds)|enlevements? (?:sur|de) la voie publique|deguerpi\\w*|installations (?:\\S+ ){0,2}?enlevees|ordures|gravats|accident\\w*|crash of bus|bus crash|car crash|road crash|collision|noyade\\w*|drown\\w*|incendie\\w*|house fire|market fire|foudre|lightning|robbers?|robbery|voleurs?|viol|rape\\w*|meurtre de|murder of|husband|wife|epoux|epouse|snake|chien\\w*|dogs?|suicide of|cult\\w* clash|heart attack|crise cardiaque|verbal attack|panic attack|cyber\\w*|(?:attacks?|attaque\\w*|slams?|blasts?) (?:\\S+ ){0,2}?(?:opposition|critics|president|gouvernement|government|ministre|minister)|vehicules (?:qui (?:seront|sont|ont ete) )?enleves|fourriere|attaques? contre la (?:liberte|democratie)|denonce\\w* (?:\\S+ ){0,3}?attaques? contre (?:sa|son|ses|leurs?) (?:famille|proches|personne|reputation|activites)");
  // Un verbe comme « attaquer » ne suffit pas : il faut des morts, un acteur armé ou un conflit suivi.
  const ARMES = mots("palais presidentiel|presidence|armee?s?|army|military|militaires?|soldats?|soldiers?|troops?|troupes?|terroris\\w*|jihad\\w*|djihad\\w*|jnim|gsim|eigs|iswap|boko haram|bandits?|gunmen|hommes armes|rebel\\w*|milic\\w*|militia\\w*|vdp|drones?|missiles?|roquettes?|rockets?|frappes?|airstrikes?|convois?|convoy|base|camp|village\\w*|civils?|civilians?|kamikaze|suicide bomber|ied|explosif\\w*|saute\\w* sur|landmine");
  const FERMETURE_ANCIENNE = mots("(?:fin de|levee? de|malgre|depuis|apres|face a|suite a|souffr\\w* de|victimes de|consequences de|impact de|(?:ans?|mois|semaines|jours) de) (?:la |sa |cette )?fermeture|leve\\w* (?:la |sa )?fermeture|reouverture|rouvr\\w*|rouvert\\w*|reopen\\w*|fermeture (?:\\S+ ){0,7}?(?:inquiet\\w*|penalis\\w*|asphyxi\\w*|pertes)|closure (?:\\S+ ){0,4}?(?:hits|hurts|anniversary)");
  const OFFENSIVE = mots("(?:frappes?|raids?|bombarde\\w*|airstrikes?|air strikes?|drone strikes?|strikes?) (?:\\S+ ){0,6}?(?:" + COMBATTANTS + ")|(?:" + COMBATTANTS + ") (?:\\S+ ){0,3}?(?:neutralis\\w*|elimine\\w*|abattus?|tues?|killed|eliminated) (?:\\S+ ){0,3}?(?:frappes?|raids?|airstrikes?|air strikes?|strikes?)"), SUBIE = mots("attaquee?s?|attaquent|attack\\w*|embuscade\\w*|ambush\\w*|attentat\\w*|massacre\\w*|assaut|(?:" + VICTIMES + ") (?:\\S+ ){0,3}?(?:tues?|morts|killed)|(?:tue|tuent|kills?|killed) (?:\\S+ ){0,3}?(?:" + VICTIMES + ")");
  const REPRISE = mots("reprend\\w*|reprennent|reconqu\\w*|tombee?s?"), ECONOMIE = mots("capital|mines?|zinc|or|uranium|usines?|societes?|compagnies?|banques?|filieres?|secteurs?|radio|marches?|ports?|aeroports?|barrages?|actifs|entreprises?|\\d+ ?%|confiance|esprits|recettes?|depenses");
  const JUGE = mots("condamne\\w*|proces|juges?|jugement|sentenced|trial|convicted|jailed|tribunal|court|en fuite");
  // Un procès, une condamnation ou une audience : le coup de force jugé est ancien.
  const PROCES = mots("a la barre|proces|tribunal|tpi|audience|verdict|requisitoire|plaidoirie\\w*|comparai\\w*|principaux accuses|accuses? (?:refutent|nient|plaident|devant(?! la presse))|box des accuses|condamnee?s? a (?:\\S+ ){0,3}?(?:ans?|mois|vie|mort|perpetuite|prison)|sentenced|convicted|jailed|trial|defendants?|procureur requiert|(?:ans|mois) de prison");
  // « Affaire du coup d'État de Ouali […] vingt ans après » : un rappel historique. Cette règle ne vaut que pour un coup de force, car un otage est parfois « libéré sept ans après » son enlèvement.
  const LOINTAIN = mots("(?:six|sept|huit|neuf|douze|quinze|vingt|trente|quarante|cinquante|soixante) ans? apres");
  const RE_MORTS = [
    new RegExp("(?<![a-z0-9-])" + N + "\\s+(?:\\w+\\s+){0,3}?(?:morts?|tues?|tuees?|dead|killed|die|died|victimes)(?![a-z0-9])"),
    new RegExp("(?<![a-z0-9-])" + N + "\\s+(?:" + VICTIMES + "|" + COMBATTANTS + "|membres|members)\\s+(?:[\\w'-]+\\s+){0,5}?(?:morts?|tues?|tuees?|dead|killed|neutralis\\w*|elimines?|eliminated|abattus?|mis hors de combat)(?![a-z0-9])"),
    new RegExp("(?<![a-z0-9])(?:tue|tuent|kills?|killed|killing|kill|claims?|fait|font|leaves?|left)\\s+(?:au moins |at least |plus de |more than |over |environ |about |some |nearly |pres de )?" + N + "(?![a-z0-9%])"),
    // « neutralisent 14 terroristes » compte des morts, « abattent 14 drones » n'en compte pas.
    new RegExp("(?<![a-z0-9])(?:neutrali[sz]\\w*|elimin\\w*|abat|abattent|abattu)\\s+(?:au moins |at least |plus de |more than |over |environ |about |some |nearly |pres de )?" + N + "\\s+(?:[\\w'-]+\\s+){0,2}?(?:" + VICTIMES + "|" + COMBATTANTS + ")(?![a-z0-9])")
  ];
  // « 1 500 terroristes » : l'espace des milliers ne sépare pas deux nombres.
  const milliers = t => t.replace(/(?<!\d)(\d{1,3}) (\d{3})(?!\d)/g, '$1$2');
  function morts(t) {
    let max = 0; t = milliers(t);
    for (const re of RE_MORTS) { const m = t.match(re); if (m) { const v = NOMBRES[m[1]] || +m[1]; if (v > max && v < 3000) max = v; } }
    return max;
  }

  /* Un bilan cumulé (« 366 frappes en six semaines », « 214 civils tués depuis août ») décrit une période, et non un fait nouveau.
     « La plus meurtrière depuis 2023 » reste en revanche un fait du jour, et « en une semaine » reste assez proche pour alerter. */
  const DUREES = "(?:semaines|mois|ans?|annees?|weeks|months?|years?)", MOIS_MOTS = "janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|january|february|march|april|june|july|august|september|october|november|december";
  const CUMUL = mots("(?:en|in|over|sur) (?:\\S+ )?(?:un|une|a|one|" + N + ") " + DUREES + "|(?:depuis|since) (?:(?:le |la |the )?(?:debut|start|beginning)|" + MOIS_MOTS + "|(?:19|20)\\d\\d|(?:pres d'|plus d'|plus de )?(?:un|une|" + N + ") " + DUREES + ")|(?:en|in) (?:" + MOIS_MOTS + ")(?! \\d)|(?:cette annee|this year|en 20\\d\\d|in 20\\d\\d|par an|a year|per year|chaque annee|bilan (?:annuel|mensuel|semestriel|trimestriel|hebdomadaire)|bulletin|(?:bi)?(?:mensuel|monthly|weekly|hebdomadaire|semestre|trimestre|quarter))");
  // « Un nouveau rapport » ou « le deuxième semestre » annoncent un bilan ; seule une « nouvelle attaque » est un fait.
  const RECORD = mots("(?<!pays )(?:la|le|les) (?:plus|premiere?s?|pire)|first|deadliest|worst|most|biggest|largest|(?:nouvel(?:le)?s?|nouveaux?|deuxieme|troisieme|quatrieme|cinquieme|second|third|fourth|fifth|another|new) (?:\\S+ ){0,2}?(?:attaque\\w*|attack\\w*|embuscade\\w*|ambush\\w*|massacre\\w*|tuerie\\w*|attentat\\w*|frappes?|strikes?|raids?|assauts?|combats|affrontements|bombardements?|bombings?|incidents?|morts)|sans precedent|unprecedented|jamais vu|s'alourdit|otages?|hostages?");

  /* « Au chevet des familles des policiers tombés au cours des attaques terroristes » : un geste de soutien, sans attaque précise. On n'ôte que ces mots,
     et seulement s'ils ferment le titre : un lieu, un bilan ou une attaque au singulier laissent l'alerte, car une visite aux blessés est parfois le premier signe d'une vraie attaque. */
  const SOUTIEN = / (?:au chevet|solidarite|soutien|condoleances|compassion|reconfort\w*) (?:\S+ ){0,3}?(?:familles?|veuves?|orphelins?|proches) (?:des |de |d')(?:\S+ ){1,4}?(?:tombee?s|tuee?s|morts|victimes) (?:\S+ ){0,3}?(?:des |d'|d' |les )(?:attaques|attentats)(?: terroristes)? *$/, AUTRE_FAIT = mots("attaquee?s?|attaquent|attentats?|embuscades?|assauts?|frappes?|explosions?|raids?|tuee?s?|morts?|blesse\\w*");
  const sansSoutien = T => { const reste = T.replace(SOUTIEN, ' '); return reste === T || present(reste, AUTRE_FAIT) ? T : reste; };

  /* « Attaques de systèmes financiers » (Le Pays, 28/12/2026) : du piratage informatique, sans violence. Comme pour les gestes de soutien, on n'ôte que ces mots :
     une vraie attaque citée dans le même titre alerte toujours. Un système peut aussi être frappé par des armes : la formule ambiguë ne s'efface donc que sans arme, force armée ni mort. */
  const PIRATES = "(?:hackers?|pirates? informatiques?|cybercriminels?)", INFORMATIQUE = new RegExp(" (?:(?:attaques?|raids?|assauts?) (?:informatiques?|numeriques?|(?:par|au|aux|de|d'|via) ?(?:un |une |des |le )?(?:rancongiciels?|ransomwares?|logiciels? (?:malveillants?|espions?)|maliciels?|virus informatiques?|deni de service|hameconnage|phishing|ddos)|(?:de |des |d'|par |par des )" + PIRATES + ")|(?:ransomware|malware|phishing|hacking|hacker|ddos|denial-of-service|computer|software) attack(?:s|ed)?|" + PIRATES + " (?:attaquent|attack(?:s|ed)?))(?= )", 'g'),
    SYSTEMES = new RegExp(" (?:attaques? (?:de|des|du|contre|sur|visant) ?(?:les |le |des |un |nos |leurs |ses )?(?:systemes?|reseaux?|serveurs?) (?:financiers?|bancaires?|informatiques?|numeriques?|d'informations?|de paiement)|attacks? (?:on|against|targeting) (?:the )?(?:financial|banking|payment|computer|it|information) (?:systems?|networks?|servers?))(?= )", 'g');
  const sansPiratage = T => { const U = T.replace(INFORMATIQUE, ' '); return present(U, ARMES) || present(U, FORCES) || morts(U) ? U : U.replace(SYSTEMES, ' '); };

  const RE_MASSE = /(?<!\d)(?:\d{2,3} \d{3}|\d{5,}) (?:\w+ ){0,3}?(?:morts?|tues?|tuees?|dead|killed)(?![a-z])/;   // dizaines de milliers de morts : le total d'une guerre

  /* ---------- GRAVITÉ D'UN FAIT ----------
     Uniquement d'après le titre, car le corps d'un article emploie ces mots de façon abstraite.
     L'agent la recalcule à chaque passage : une règle corrigée vaut donc aussitôt pour toute la semaine affichée. */
  function gravite(titre, theme, conflits) {
    const T = sansPiratage(sansSoutien(norm(titre))), rien = { g: 0, type: null }; let type = null, g = 0;
    if (horsSujet(titre, T) || present(T, ANALYSE) || present(T, FAIT_DIVERS)) return rien;
    for (const t of TYPES) if (present(T, t.re) && t.poids > g) { g = t.poids; type = t.id; }
    const m = morts(T);
    if (g < 3 && (present(T, FRAPPENT) || present(T, FRAPPE)) && (m || present(T.replace(CIBLES, ' x '), ARMES) || present(T, FORCES) || present(T, FRAPPE) && conflits.some(c => c !== 'c_aes'))) { g = 3; type = 'attaque'; }
    if (g < 3 && (present(T, ATTAQUE_FAIBLE) || present(T, COMBATS)) && (m || present(T, ARMES) || present(T, FORCES) || present(T, COMBATS_LIEU) && theme === 'S' || (present(T, COMBATS) && conflits.some(c => c !== 'c_aes')))) { g = 3; type = 'attaque'; }
    if (g < 3 && theme === 'S' && present(T, RIPOSTE) && conflits.some(c => c !== 'c_aes')) { g = 3; type = 'attaque'; }
    if (type === 'attaque' && present(T, OFFENSIVE) && !present(T, SUBIE)) type = 'operation';
    if (type === 'attaque' && (fortuit(T) || / (?:bousculades?|stampedes?) /.test(T))) { type = 'humanitaire'; g = 3; }   // avalanche, inondation, usine qui explose : des morts, mais aucun agresseur
    if (!type) return rien;
    if (type === 'rupture' && present(T, FERMETURE_ANCIENNE)) return rien;
    const combat = type === 'attaque' || type === 'operation';
    if (combat && (present(T, CUMUL) && !present(T, RECORD) || type === 'operation' && m >= 500 || RE_MASSE.test(T))) return rien;
    if (type === 'attaque' && !m && !conflits.length && !present(T, ARMES) && !present(T, COMBATS_LIEU)) g = 1;
    // « Le Burkina prend le contrôle de son zinc » : sans force armée ni conflit suivi, il s'agit d'économie.
    if (type === 'prise' && theme !== 'S' && !m && !conflits.length && !present(T, ARMES) && !present(T, FORCES) && !(present(T, REPRISE) && !present(T, ECONOMIE))) return rien;
    if ((combat || type === 'prise') && theme !== 'S' && !m) g = Math.min(g, 2);
    if (m >= 50) g += 3; else if (m >= 10) g += 2; else if (m >= 3) g += 1;
    if (present(T, INCERTAIN)) g -= 2;
    if (type === 'coup' && (present(T, PROCES) || present(T, LOINTAIN))) return rien; else if (type === 'coup' && present(T, JUGE)) g -= 2;                        // procès d'un ancien coup de force
    if (/\?/.test(titre)) g -= 1;
    return g > 1 ? { g, type } : rien;
  }

  /* ---------- TITRES TRADUITS ----------
     Un média arabe, hébreu, persan ou espagnol est traduit par une machine avant d'être jugé. Elle se trompe toujours aux mêmes endroits :
     « مسيّرة » veut dire drone et marche, « bombardeo » devient « attentat ». Le mot d'origine tranche. */
  const GREVE_VRAIE = /إضراب|اعتصاب|שבית|забастов|страйк|huelga|\bparo\b|\bgreves?\b|\bgrev|罢工|罷工|파업|हड़ताल|ہڑتال/i, FRAPPE_DITE = /ضرب|حمل[ةهات]|هجوم|תקיפ|תקפ|удар|атак|ataque|bombarde|袭|襲|打击|打擊|공습|saldır|हमल|حمل/i;
  const ATTENTAT_VRAI = /تفجير|إرهاب|انتحار|عبوة|مفخخ|اغتيال|פיגוע|מחבל|بمب.?گذار|ترور|теракт|покушен|взрывчат|atentado|coche ?bomba|carro ?bomba|bombal[ıi]|intihar|ter[öo]r|suikast|爆炸|恐怖|دھماک|خودکش|आत्मघाती/i;
  const TIR_DIT = /قصف|بمباران|bombarde|обстр[іие]л|бомб|轰炸|轟炸/i;
  const genre = (s, un, ce, mot) => s.replace(/(?<![\p{L}])(?:(de |à )?(l[’'])|(d[’'])|(un |cet ))?(attentat)(s?)(?: à la bombe)?(?![\p{L}])/giu, (m, p, l, d, u, a, x, ou) => {
    const M = /^\p{Lu}/u.test(m), pl = x ? 's' : ''; let r;
    if (l) { const c = { un: p ? (p[0] === 'd' ? 'du ' : 'au ') : 'le ', une: (p || '') + 'l’' }[un]; r = c + mot + pl; } else if (d) r = (un === 'une' ? 'd’' : 'de ') + mot + pl; else if (u) r = (/^c/i.test(u) ? ce : un + ' ') + mot + pl; else r = mot + pl;
    return M ? r[0].toUpperCase() + r.slice(1) : r; });
  /* Changer le mot change son genre : « une marche abattue » devient « un drone abattu », « un nouvel attentat meurtrier » « une nouvelle attaque meurtrière ». Seules des formes sûres sont accordées. */
  const AVANT = { nouvel: 'nouvelle', nouveau: 'nouvelle', nouveaux: 'nouvelles', premier: 'première', premiers: 'premières', dernier: 'dernière', derniers: 'dernières', second: 'seconde', grand: 'grande', seul: 'seule', violent: 'violente', violents: 'violentes', important: 'importante', importants: 'importantes', récent: 'récente', récents: 'récentes', gros: 'grosse', vaste: 'vaste', double: 'double', autre: 'autre', énième: 'énième', deuxième: 'deuxième', troisième: 'troisième', simple: 'simple' };
  const DETERMINANT = { un: 'une', le: 'la', ce: 'cette', cet: 'cette', du: 'de la', au: 'à la', aucun: 'aucune', quel: 'quelle', tel: 'telle' };
  const ADJECTIF = "(?:\\p{L}{3,}ien|(?:améric|afric|mexic|dominic)ain|meurtrier|sanglant|violent|récent|présumé|revendiqué|attribué|perpétré|mené|lancé|commis|survenu|raté|déjoué|avorté|manqué|coordonné|ciblé|visé)";
  const accorde = w => w.replace(/(?<=ien)(?=s?$)/, 'ne').replace(/ier(s?)$/, 'ière$1').replace(/(ain|ant|ent|é|commis|survenu)(s?)$/, (m, a, x) => (a === 'commis' ? 'commise' : a + 'e') + x);
  const grand = (a, b) => /^\p{Lu}/u.test(a) ? b[0].toUpperCase() + b.slice(1) : b;
  const DEVANT = new RegExp("(?<!\\p{L})(?:(un|le|cet?|du|au|aucun|quel|tel) )?(" + Object.keys(AVANT).join('|') + ") (?=attaques?(?!\\p{L}))", 'giu');
  const feminin = f => f.replace(DEVANT, (m, d, q) => grand(m, (d ? DETERMINANT[d.toLowerCase()] + ' ' : '') + AVANT[q.toLowerCase()] + ' '))
    .replace(/(?<!\p{L})([Uu])n tel (?=attaque(?!\p{L}))/gu, '$1ne telle ').replace(/(?<!\p{L})(aucun|quel|tel) (?=attaque(?!\p{L}))/giu, (m, d) => grand(m, DETERMINANT[d.toLowerCase()] + ' '))
    .replace(new RegExp("(?<!\\p{L})(attaques?(?: terroristes?| armée?s?| \\p{L}{3,}(?:ienne|aine|ière|ante|ée)s?)?) (" + ADJECTIF + "s?)(?!\\p{L})", 'giu'), (m, a, w) => a + ' ' + accorde(w)).replace(new RegExp("(?<!\\p{L})(attaques? \\p{L}+) (" + ADJECTIF + "s?)(?!\\p{L})", 'giu'), (m, a, w) => a + ' ' + accorde(w))
    .replace(new RegExp("(?<!\\p{L})(attaques? \\p{L}+ et (?:\\p{L}+-)?)(" + ADJECTIF + "s?)(?!\\p{L})", 'giu'), (m, a, w) => a + accorde(w))
    .replace(/(?<!\p{L})(attaques?(?: \p{L}+){0,2} (?:a|ont|avait|avaient|aurait|auraient) été \p{L}+é)(s?)(?!\p{L})/giu, '$1e$2');
  const MASCULIN = w => w.replace(/(ien)ne(s?)$/, '$1$2').replace(/(ain|é|abattu|détruit)e(s?)$/, '$1$2');
  const AVANT_DRONE = { nouvelle: 'nouveau', nouvelles: 'nouveaux', première: 'premier', premières: 'premiers', dernière: 'dernier', dernières: 'derniers', petite: 'petit', petites: 'petits', seconde: 'second', seule: 'seul', grosse: 'gros', grande: 'grand', deuxième: 'deuxième', troisième: 'troisième', autre: 'autre', énième: 'énième', simple: 'simple' }, UN = { une: 'un', la: 'le', cette: 'ce', aucune: 'aucun', quelle: 'quel' };
  const DEVANT_DRONE = new RegExp("(?<!\\p{L})(?:(une|la|cette|aucune|quelle) )?(" + Object.keys(AVANT_DRONE).join('|') + ") (?=drones?(?!\\p{L}))", 'giu');
  const masculin = f => f.replace(DEVANT_DRONE, (m, d, q) => grand(m, (d ? UN[d.toLowerCase()] + ' ' : '') + AVANT_DRONE[q.toLowerCase()] + ' '))
    .replace(/(?<!\p{L})(une|cette|aucune|quelle) (?=drone(?!\p{L}))/giu, (m, d) => grand(m, UN[d.toLowerCase()] + ' ')).replace(/(?<!\p{L})([Dd])e le (?=(?:\p{L}+ )?drone)/gu, '$1u ').replace(/(?<!\p{L})à le (?=(?:\p{L}+ )?drone)/gu, 'au ')
    .replace(/(?<!\p{L})(drones?) (\p{L}{3,}ienne|(?:améric|afric)aine)(s?)(?!\p{L})/giu, (m, a, w, x) => a + ' ' + MASCULIN(w + x))
    .replace(/(?<!\p{L})(drones?(?: \p{L}+)?) ((?:intercept|détect|lanc|neutralis|tomb|piég|charg|utilis|dirig|identifi|envoy|repér|écras)ée|abattue|détruite)(s?)(?!\p{L})/giu, (m, a, w, x) => a + ' ' + MASCULIN(w + x))
    .replace(/(?<!\p{L})(drones?(?: \p{L}+){0,3} (?:(?:a|ont|avait|avaient|aurait|auraient) été|(?:s[’'])?(?:est|sont)|se (?:serait|seraient)) (?:\p{L}+é|abattu|détruit))e(s?)(?!\p{L})/giu, '$1$2');
  // langue | mot d'origine | sauf si | corrections
  const CONTRESENS = [
    ['ar', /(?:^|[^\u0621-\u064a])(?:ال|وال|بال|لل|[وبلف])?مس[يى]ّ?ِ?ر(?:ة|ات|تين|تان)/, /احتجاج|حاشد|مظاهر|تضامن|سلمية|جماهير|مسيرته|مسيرة السلام/, [[/lors d[’']une marche visant/g, 'par un drone qui visait'], [/([Uu])ne marche d[’']attaque/g, '$1ne attaque de drone'], [/([Uu])ne (autre |nouvelle )?marche(?! vers )(?![\p{L}])/gu, (m, u, q) => u + 'n ' + (q === 'nouvelle ' ? 'nouveau ' : q || '') + 'drone'], [/(?<!\p{L})([Ll])a (nouvelle |première |dernière )?marche(?! vers )(?!\p{L})/gu, '$1e $2drone'], [/Marches(?!\p{L})/gu, 'Drones'], [/(?<!\p{L})marches(?!\p{L})/gu, 'drones'], [/(?<!\p{L})(?<![Ee]n )(?:(?<=(?:de|par|cette|chaque|aucune|autre|première|deuxième|troisième|dernière|nouvelle|petite) )marche|marche(?! (?:vers|sur|contre|avec|dans|à|au|aux)(?!\p{L})))(?!\p{L})/gu, 'drone']]],
    ['ar', /شظايا|شظية/, null, [[/(chutes?) d[’']obus/g, '$1 de débris'], [/d[’']un éclat d[’']obus/g, 'd’un débris'], [/([Dd])es éclats d[’']obus/g, '$1es débris'], [/d[’']éclats? d[’']obus/g, 'de débris'], [/éclats? d[’']obus/g, 'débris']]],
    ['ar', /البرهان/, null, [[/^La preuve(?= ?:)/, 'Al-Burhan']]],
    ['ar', /الساحل ال[أا]فريقي/, null, [[/la (« ?|")?côte africaine/gi, 'le $1Sahel africain']]],
    ['ar', /(?:^|[^\u0621-\u064a])الشرع(?![\u0621-\u064a])/, null, [[/la charia/g, 'al-Charaa']]],
    ['ar', /التصدي/, null, [[/annonce(nt)? (?:sa|leur) réponse aux/g, 'annonce$1 repousser des']]],
    ['fa', /پزشکیان/, null, [[/^(?:Les experts médicaux|Médecins|Les médecins) (?:disent|ont dit)/, 'Pezeshkian dit'], [/^(?:Les experts médicaux|Les médecins|Médecins)/, 'Pezeshkian']]],
    ['fa', /بقائی|بقایی/, null, [[/^Survie(?= ?:)/, 'Baghaï']]],
    ['fa', /فردو/, null, [[/(?<!\p{L})Ford(?!\p{L})/gu, 'Fordo']]], ['he', /פורדו/, null, [[/(?<!\p{L})Purdue(?!\p{L})/gu, 'Fordo']]],
    ['fa', /دانشجو/, null, [[/[Ll][’']étudiant Kamran|Kamran l[’']étudiant/g, 'Kamran Daneshjoo']]],
    ['fa', /پردیس/, null, [[/sur le campus/g, 'à Pardis']]], ['fa', /گازگرفتگی/, null, [[/gazages/g, 'intoxications au gaz']]],
    ['he', /זירת נפילה/, null, [[/sur les lieux d[’']une chute/g, 'sur un point d’impact']]], ['he', /דיווח/, null, [[/^(?:Un )?[Rr]eportage/, 'Selon des informations']]], ['he', /נתב/, null, [[/([Ll])a route nationale israélienne/g, '$1’aéroport Ben-Gourion'], [/(Ben-Gourion (?:est|sera|reste|restera|demeure|demeurera|a été|était) (?:\p{L}+é|ouvert))e(?!\p{L})/gu, '$1']]],
    ['ru', /Путин[а-я]* поручил|Поручил/i, null, [[/Poutine (?:a reçu l[’']ordre|a été chargé|est chargé|chargé|a chargé) de/g, 'Poutine a donné l’ordre de'], [/Poutine a reçu l[’']ordre/g, 'Poutine a donné l’ordre']]],
    ['uk', /[Уу]дар[а-яіїє]* по/, null, [[/([Uu])n coup dur pour/g, (m, u) => (u === 'U' ? 'F' : 'f') + 'rappe sur'], [/(?<!\p{L})coup dur (?:pour|sur)/gu, 'frappe sur']]],
    ['zh', /伊(?!拉克|斯兰|斯蘭)/, /伊拉克/, [[/Irak/g, 'Iran'], [/irakien/g, 'iranien']]],
    ['am', /ደበደበ/, null, [[/critique/g, 'bombarde']]],
    ['ur', /مستونگ/, null, [[/Mustang/g, 'Mastung']]], ['ur', /گریز/, null, [[/Graz/g, 'Gurez']]], ['ur', /خوارج/, null, [[/Khawarij|Khawaris/g, '« Khawarij »']]],
    ['es', /balsero/, null, [[/chevrons/g, 'migrants en radeau']]], ['es', /Tren de Aragua/, null, [[/(?:la faction |le )?[Tt](?:rain d[’']|rain |ren de )Aragua/g, 'le gang Tren de Aragua'], [/(?<!\p{L})du (« ?|")?le gang/gu, 'du $1gang'], [/(?<!\p{L})à (« ?|")?le gang/gu, 'au $1gang'], [/(gang Tren de Aragua(?: ?[»"])?,? \p{L}+é)e(?!\p{L})/gu, '$1']]]
  ];
  function redresser(fr, original, src) {
    let f = String(fr || ''); const o = String(original || ''), l = (src || {}).langue;
    for (const [q, mot, sauf, par] of CONTRESENS) if (q === l && mot.test(o) && !(sauf && sauf.test(o))) { const avant = f; par.forEach(([a_, b_]) => f = f.replace(a_, b_)); if (f !== avant && /drone/i.test(f) && /marche/i.test(avant)) f = masculin(f); }
    if (/attentat/i.test(f) && !ATTENTAT_VRAI.test(o)) f = TIR_DIT.test(o) ? genre(f, 'un', 'ce ', 'bombardement').replace(/(?<!\p{L})([Nn])ouvel (?=bombardement)/gu, '$1ouveau ') : FRAPPE_DITE.test(o) ? feminin(genre(f, 'une', 'cette ', 'attaque')) : f;
    if (/gr[èe]ve/i.test(f) && FRAPPE_DITE.test(o) && !GREVE_VRAIE.test(o)) f = f.replace(/(?<!\p{L})([Gg])r[èe]ve(s?)(?!\p{L})/gu, (m, g, s) => (g === 'G' ? 'F' : 'f') + 'rappe' + s);
    if (l === 'es' && (src || {}).pays === 'MX' && /\bEU\b/.test(o)) f = f.replace(/[Ll][’'](?:UE|Union européenne)/g, 'Washington');
    if (l === 'es' && (src || {}).pays === 'CO' && /Pamplona/.test(o)) f = f.replace(/Pampelune|Pamplona/, 'Pamplona (Colombie)');
    return f.replace(/\s+/g, ' ').trim();
  }

  /* Les médias étrangers racontent une guerre avec d'autres tournures : « a été visé », « chute de débris », « N Palestiniens tués ».
     Ces mots ne valent que pour eux, et seulement dans un conflit suivi ou avec une arme. Ils commentent aussi beaucoup : on écarte d'abord la réaction, l'hypothèse et le simple repère de temps. */
  const FORT = "(?:attaques?|frappes?|bombardements?|offensives?|attentats?|raids?|agressions?|hostilites|guerre|escalade)";
  const CADRE = new RegExp(" (?:apres|suite (?:a|aux?)|a la suite (?:de|des|d')|en meme temps que|(?<!(?:fait|font) )face (?:a|aux?)|au milieu (?:de|des|d')|au moment de|pour (?:justifier|discuter de|rendre compte des?)|concernant|a propos (?:de|des)|au sujet (?:de|des)|depuis|avant|lors (?:de|des|d')(?= (?:la |les |l')?(?:nouvelles? )?(?:attaques|frappes) (?:americain|israel))) ?(?:\\S+ ){0,4}?(?:l'|d')?" + FORT + "(?= ).*$");
  const PARTICIPE = / (?:zone|sites?|installations?|bases?|complexes?|raffineries?|batiments?) (?:\S+ )?(?:attaque|bombarde|frappe|vise|touche)e?s? (?:par|a|en|mais) /g;
  const COMMENTAIRE = mots("condamn\\w*|denonc\\w*|acte d'agression|violation flagrante|convenue?|coulisses|rien d'immediat|chasse aux sorcieres|\\d+ % des (?:attaques|frappes)|qualifi\\w*|comment(?:e|ent|aires?)|a commente|(?<!infrastructures? )critiqu\\w*|justifi\\w*|accus\\w* (?:\\S+ ){0,3}?(?:de|d') ?(?:preparer|developper|vouloir)|nie|nient|dement|dementent|nie avoir|reactions?(?! (?:aigue|de stress|au stress))|appell\\w* (?:\\S+ ){0,4}?(?:a|au)|a appele|exhort\\w*|exig\\w*|demandent?|visite\\w*|carte (?:des|de)|images? (?:satellites?|d'attaque)|videos? qui circul\\w*|declaration complete|discut\\w*|s'entreti\\w*|conference de presse|evaluer\\w*|consequences?|predi\\w*|previsions?|experts?|universitaire|admet|reconnait|declassifi\\w*|objectifs? derriere|lecons?|equations?|destitu\\w*|impeachment|montrent|aggraver\\w*|exerce\\w* une (?:nouvelle )?pression|contrecarr\\w*|marches?|succession|projette|elections?|referendum|espoir de|sportives?|sports?|avertissements? aux voyageurs|directives|instructions|perturbation des vols|annul\\w* (?:\\S+ ){0,3}?vols|visent a|fiere?s? de|diminution|nombre d'attaques|combattu (?:au|en)|reportage|dorment|se refugient|ses compatriotes|prennent? (?:beaucoup )?de temps|prendront|rumeurs?|estimations?|adieux|parcours de|reponse (?:du|telephonique)|a survecu|nouvelle de mon|millions? de (?:shekels|dollars|euros)|augmentation du nombre|accusee?s? d'attentats|verification des faits|teste(?:nt)? la (?:volonte|patience|disposition)|montre (?:a|que|qu'\\S+)|(?:manifest\\w*|protest\\w*) (?:contre|devant)|sont (?:\\S+ )?protestees?|(?:a|ont) dementi (?:les|la|l'\\S+|le|des|avoir|que|toute|tout)|discussions?|legislation|brent|contrats a terme|(?:prix|cours) du (?:petrole|brut|baril)|tentative d'assassinat (?:contre lui|contre trump|de trump)|a l'assassinat de (?:trump|responsables|hauts)");
  const HYPOTHESE = mots("si (?:l'|le |la |les )?\\S+ (?:attaqu|frapp)\\w*|possibilite|eventuel\\w*|envisag\\w*|se prepar\\w*|en vue d'une?|de peur (?:que|de)|(?<!aucun )risque (?:que|de)|menace d'attaque|menace de \\S+er|a menace|promis|promet\\w*|repondr\\w*|ciblerons|frapperons|est-elle a venir|n'a pas encore|pas encore|preparer (?:des|une) (?:attaques?|frappes?)|plans? d'attaque|dejouee?s?|prevoyait|prochaines? (?:attaques?|frappes?)|transporte|deplacent|aurait pu|allait exploser|n'a pas ete tue|en cas (?:de|d'\\w+)|menacerait|devrai(?:t|ent)|deploier(?:a|ont)|prepare(?:nt)? (?:de |une? |des )?(?:\\S+ ){0,2}?(?:attaques?|frappes?)|prendra|contre toute (?:attaque|frappe)|(?:met|mettent) en garde (?:\\S+ ){0,5}?contre (?:toute|des|une|de)|pourrai(?:t|ent) (?:se prolonger|durer|s'etendre|reprendre|entrainer|provoquer)");
  const SERVICE = mots("(?:les|dans les) coulisses (?:des|du|de)|magnitude et epicentre|heure exacte|epicentre du dernier|tremblement (?:au|en|aux|a) \\S+ (?:\\S+ )?(?:en direct|aujourd'hui)|horoscope|restes de guerre|munitions non explosees|tirs? (?:aeriens?|en l'air) a l'occasion|qui (?:etait|est|sont|etaient)|qu'est-ce (?:que|qu'\\S+)|quelles? (?:est|sont|etait)|que sait-on|en photos|voici (?:qui|ce que)|ce qu'il faut savoir|dans quels? pays|pays dans lesquels|evenements majeurs|scooters?|livreurs?|pyrotechni\\w*|petards?|feux d'artifice|poudre|procureur general");
  const CHOSE = "(?:ambassades?|consulats?|bases?|aeroports?|raffineries?|installations?|centrales?|sites?|complexes?|navires?|petroliers?|ports?|convois?|residences?|maisons?|immeubles?|quartiers?|positions?|usines?|ponts?|villes?|batiments?|mosquees?|hopital|hopitaux|provinces?|gouvernorats?|camps?|reseau|entrepots?|ecoles?|garage|flotte|iles?|reunion|commandants?|responsables?|secteur)";
  const SENSIBLE = "(?:ambassades?|consulats?|aeroports?|raffineries?|petroliers?|bases? (?:militaires?|aeriennes?|navales?|americaines?))";
  const TOUCHER = "(?:frappe(?:e|es|s|nt|r)?|bombardent?|attaquent|cible(?:e|es|s|nt|r)?|ciblage|pri(?:s|se|ses) pour cible|vise(?:e|es|s|nt)?|visant|touchee?s?|endommagee?s?|bombardee?s?|incendiee?s?|detruit\\w*|attaquee?s?|attaquer|heurte)", ENGIN = "(?:drones?|missiles?|roquettes?|obus|projectiles?|intercepteurs?|vehicules? aeriens? sans pilote)", DEBRIS = "(?:debris|fragments?|eclats?|restes d'un (?:missile|drone)|restes d' un (?:missile|drone))";
  // [type, gravité, formule, 1 si un pays en guerre, une arme ou une force armée doit être cité]. Les élisions sont détachées : « l' ambassade ».
  const TOURNURES = [
    ['prise', 4, "(?:captur\\w*|s' empar\\w*|conqui\\w*|repris|pris le controle) (?:\\S+ ){0,7}?(?:bataille|combats|affrontements|offensive)", 0],
    ['attaque', 3, "(?:attaques?|bombardements?|frappes?|raids?|assauts?) (?:\\S+ ){0,7}?" + CHOSE + "|attaques? aeriennes?|attentat suicide|voiture piegee|kamikaze|(?:largu\\w*|utilis\\w*|cible\\w*|bombard\\w*) (?:\\S+ ){0,8}?(?:mere (?:de toutes les|des) bombes|(?:plus )?grosse bombe)", 0],
    ['attaque', 3, "(?:" + TOUCHER + "|ciblage|attaques?|degats|explosions?|victimes? de) (?:\\S+ ){0,5}?" + SENSIBLE + "|" + SENSIBLE + " (?:\\S+ ){0,8}?(?:" + TOUCHER + "|victimes? (?:\\S+ ){0,3}?attaques?)", 0],
    ['attaque', 3, "(?:frappent|bombardent|pilonnent|attaquent|(?:a|ont) (?:frappe|bombarde|pilonne|attaque)) (?:(?:l'|le|la|les|un|une|des|du) )?\\S+|(?:tue\\w*|morts?|blesse\\w*) (?:\\S+ ){0,8}?" + DEBRIS, 1],
    ['attaque', 3, TOUCHER + " (?:\\S+ ){0,6}?" + CHOSE + "|" + CHOSE + " (?:\\S+ ){0,8}?(?:a|ont|aurait|auraient) (?:\\S+ )?ete (?:\\S+ )?" + TOUCHER + "|" + CHOSE + " (?:\\S+ ){0,6}?(?:bombarde|attaque|cible|vise)e?s?|ciblent|ciblage de|attaquai(?:t|ent)|destruction (?:\\S+ ){0,3}?" + CHOSE + "|degats (?:\\S+ ){0,4}?" + CHOSE, 1],
    ['attaque', 3, "(?:intercept\\w*|abat\\w*|detrui\\w*|destruction|neutralis\\w*|tir\\w*|lanc\\w*|vagues?|salves?|chutes?|tombee?s?) (?:\\S+ ){0,5}?" + ENGIN + "|" + ENGIN + " (?:\\S+ ){0,12}?(?:intercept\\w*|abattus?|lancee?s?|tiree?s?|tombee?s?|tombent|tombe|heurt\\w*|allum\\w*|provoqu\\w*|s' est ecrase|vis\\w*|cibl\\w*|pointe)", 1],
    ['attaque', 3, DEBRIS + " (?:\\S+ ){0,8}?(?:tomb\\w*|morts?|tue\\w*|blesse\\w*|incendi\\w*|declench\\w*)|(?:chutes?|tombee?s?|tombent) (?:\\S+ ){0,4}?" + DEBRIS + "|point d' impact", 1],
    ['attaque', 3, "(?:tirs|lancements) (?:\\S+ ){0,10}?(?:iraniens?|russes?|detectee?s?|identifiee?s?|tue)|sirenes (?:\\S+ ){0,2}?retentissent|explosions? (?:\\S+ ){0,9}?(?:pres d\\S*|entendue?s?|entendu|retenti|signalee?s?|a|en|lieu)|(?:plusieurs|bruit d') explosions|explose\\w* (?:\\S+ ){0,5}?mine|sous le feu|represailles|(?:envahi\\w*|prend d' assaut|prennent d' assaut) (?:\\S+ ){0,3}?(?:bastions?|positions?|ville|base)|coup d' (?:envoi|ouverture)|premier coup|(?:tue|tuent|ont tue|a tue|ete tuee?s?|eliminee?s?|elimination|assassinee?s?|annonc\\w* (?:\\S+ ){0,3}?assassinat|assassinat (?:a|en|du|d' un|des) |martyre de \\d+|\\S+ martyrs|perdu la vie)(?= )|tent\\w* (?:de|d') (?:\\S+ )?(?:tuer|assassiner|eliminer|detruire)|decede?s? (?:\\S+ ){0,6}?suite|morts? (?:\\S+ ){0,6}?(?:attaques?|frappes?|bombardements?)|escalade iranienne|attentats?|bombardements?|raids?|(?:attaques?|frappes?) (?:contre|sur|en|au|a)|affrontements? entre|repression|reprime(?:nt)?", 1],
    ['operation', 3, "(?:reprend|reprennent|a repris|ont repris|relancent?|annonc\\w* (?:\\S+ ){0,3}?reprise) (?:\\S+ ){0,4}?(?:guerre|hostilites|operations?|combats|attaques|frappes|bombardements)|lancent? (?:\\S+ ){0,5}?operation|debut d' une operation|siege (?:etouffant|de la ville|des houthis)", 1],
    ['accord', 3, "(?:fin|violations?|viole\\w*|prend fin|terminee?|expir\\w*) (?:\\S+ ){0,8}?(?:treve|cessez-le-feu)|(?:treve|cessez-le-feu) (?:\\S+ ){0,10}?(?:prend fin|terminee?|expir\\w*|viole\\w*|en vigueur)|(?:profit\\w*|utilis\\w*) (?:\\S+ ){0,3}?(?:treve|cessez-le-feu)|echange (?:\\S+ ){0,5}?prisonniers", 0],
    ['rupture', 3, "fermeture (?:\\S+ ){0,5}?espaces? aeriens?|ferme (?:\\S+ ){0,3}?espace aerien|ciel (?:\\S+ ){0,3}?fermee?|suspen\\w* (?:\\S+ ){0,11}?trafic aerien|restrictions? (?:aeriennes?|de vol)|romp(?:t|ent) (?:ses|leurs|toutes?) (?:\\S+ ){0,2}?(?:liens|relations)|rappelle(?:nt)? (?:\\S+ ){0,4}?ambassadeur|(?:declare|qualifie) (?:\\S+ ){0,4}?etat agresseur", 0],
    ['sanction', 3, "(?:impose\\w*|interdi\\w*) (?:\\S+ ){0,5}?importations? (?:\\S+ ){0,8}?(?:gaz|petrole|russes?|russie|iran\\w*)", 0],
    ['nucleaire', 3, "centrale nucleaire (?:\\S+ ){0,10}?(?:sans electricite|sans alimentation)|perte de l' alimentation (?:\\S+ ){0,8}?nucleaire", 0],
    ['humanitaire', 3, "(?:\\d{1,3} \\d{3}|\\d{5,}|\\d{2,} mille|(?:dizaines|centaines) de milliers) (?:\\S+ ){0,4}?deplacee?s?|catastrophe (?:alimentaire|humanitaire)", 0]
  ].map(([type, g, re, lie]) => ({ type, g, re: mots(re), lie }));
  const ENGINS_DITS = mots(ENGIN + "|" + DEBRIS), ARME_DITE = mots(ENGIN + "|defenses? aeriennes?"), SENSIBLE_VISE = mots("(?:attaques?|bombardements?) (?:contre|sur|visant) (?:\\S+ ){0,3}?" + SENSIBLE), TOUCHER_DIT = mots(TOUCHER), AUTRE_VISEE = mots("sanctions?|droits de douane|mandat|tarifs?|prix|impots?|campagne (?:de|contre|publicitaire|electorale)|publicite|investiss\\w*"), OTAGE_DIT = mots("otages?|ravisseurs?|(?:sauv\\w*|liber\\w*) (?:\\S+ ){0,7}?(?:enlevee?s?|kidnappee?s?)|(?:bandits?|forces|soldats|armee|troupes|inconnus|assaillants) (?:\\S+ ){0,8}?(?:enlevent|kidnappent|ont (?:enleve|kidnappe))|" + COMBATTANTS + "|hommes armes|enlevee?s? par");
  // Des morts qui ne doivent rien à la guerre.
  const AUTRE_MORT = mots("intoxications?|epidemie|dengue|grippe|alcool\\w*|routiers?|route|bus|car|train|gaz|prisons?|prisonniers|noy\\w*|froid|pluies|effondr\\w*|mur|toit|maladies?|cancer|feminicides?|acteur|actrice|musicien|legende|mine de charbon|executee?s? pour|peine de mort|vague de chaleur|(?<!attentat |attentats |attaque )suicide|sa femme|son mari|son epouse|beaux-fils|conjointe?|elephant|chiens?|veterinaires?|taureau");
  const RE_TUES = [new RegExp(" " + N + " (?:[^\\d\\s]+ ){0,7}?(?:tuee?s?|morte?s?|deces|martyrs?|perdu la vie)(?= )"), new RegExp(" (?:tuant|faisant|tue|ont tue|a tue|martyre de|bilan (?:[^\\d\\s]+ ){0,9}?(?:a|atteint|de)) (?:au moins |plus de |environ )?" + N + "(?= (?:$|(?!%|ans|jours|heures|blesse)\\S))"),
    new RegExp(" (?:la )?mort de (?:au moins )?" + N + "(?= (?!%|ans|jours|heures)\\S)"), new RegExp(" (?:nombre|bilan) (?:des |de )?(?:victimes|morts|tues) (?:[^\\d\\s]+ ){0,14}?(?:passe|porte|monte|eleve|atteint) (?:a |de )?" + N + "(?= )")];
  const unMort = T => / (?:une?|un) (?:[^\d\s]+ ){0,3}?(?:est morte?|a ete tuee?|tuee?|a perdu la vie) | (?:a|ont) tue (?:un|une|le|la|l')(?: |(?=[a-z]))/.test(T);
  const tues = T => { let m = morts(T); const t = milliers(T); RE_TUES.forEach(re => { const x = re.exec(t), v = x && (NOMBRES[x[1]] || +x[1]); if (v > m && v < 3000) m = v; }); return m; };
  const blessesDits = T => / (?:\d{1,4}|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|plusieurs|des) (?:\S+ ){0,5}?blessee?s? /.test(T) || / bless(?:ant|e|ent) (?:\S+ )?(?:personnes|\d+) /.test(T);
  const LONGUE = / (?:lors|au cours) de (?:plus de )?\d+(?: \d{3})? operations | depuis (?:l'arrivee|la reprise|la treve|l'accord|le cessez-le-feu) | en (?:(?:moins|plus) de )?(?:\d+|deux|trois|quatre|cinq|six) (?:semaines|mois|ans) /;   // un total de plusieurs semaines n'est pas un fait du jour
  const enGuerre = pays => (pays || []).some(p => CONFLITS.some(c => c.terre && c.terre.includes(p)));
  function graviteTraduite(f, theme, conflits, pays) {
    const T = norm(f).replace(/ ce que l'on sait /, ' '), rien = { g: 0, type: null }, m = tues(T), bilan = m || blessesDits(T) || unMort(T);
    if (present(T, SERVICE) || !bilan && (present(T, COMMENTAIRE) || present(T, HYPOTHESE))) return rien;
    // « L'aéroport de Dubaï annule ses vols après les attaques » : sans ces derniers mots, il ne reste aucune attaque. Un bilan garde le titre entier.
    const U = bilan ? T : ' ' + String(f).replace(/ce que l[’']on sait/i, '').split(/[;:|,.…]+(?=\s|$)|\s[-–—]\s/).map(s => norm(s).replace(CADRE, ' ').replace(PARTICIPE, ' ').trim()).join(' ').trim() + ' ';
    const question = /\?/.test(f) ? ' ?' : ''; let q = gravite(U + question, theme, conflits);
    if (q.type === 'otages' && !present(U, OTAGE_DIT)) q = rien;
    if (q.type === 'humanitaire' && !bilan && / (?:seismes?|explosions?) /.test(U) && !/ (?:[6-9](?: \d)? |magnitude [6-9])/.test(U)) q = rien;
    if (q.type === 'sanction' && / levee? | abandonn\w* /.test(U)) q = rien;
    const bonus = m >= 50 ? 3 : m >= 10 ? 2 : m >= 3 ? 1 : 0; if (q.g === 3 && q.type === 'attaque' && bonus && !present(U, CUMUL) && !LONGUE.test(U)) q = { g: 3 + bonus, type: 'attaque' };
    if (q.g >= 3 || horsSujet(f, T) || present(U, ANALYSE) || present(U, FAIT_DIVERS) && !present(U, ENGINS_DITS) && !present(U, SENSIBLE_VISE)) return q;
    const D = U.replace(/'(?=[a-z0-9])/g, "' "), guerre = enGuerre(pays) || conflits.length > 0, lie = guerre || theme === 'S' || present(U, ENGINS_DITS) || present(U, FORCES), catastrophe = present(U, ACCIDENT) && !ASSAUT.test(U);
    let t = null, debut = D; if (m >= 10 && catastrophe) t = { type: 'humanitaire', g: 3 };
    for (const x of t ? [] : TOURNURES) { if (x.lie && !lie || x.type === 'attaque' && present(U, AUTRE_VISEE)) continue; x.re.lastIndex = 0; const r = x.re.exec(D); if (r) { t = x; debut = D.slice(0, r.index + r[0].length); break; } }
    if (!t && m && (guerre || theme === 'S' && m >= 5) && !catastrophe && !present(U, AUTRE_MORT)) t = { type: 'attaque', g: 3 };
    if (!t && m && present(U, TOUCHER_DIT) && !catastrophe && !present(U, AUTRE_MORT)) t = { type: 'attaque', g: 3 };
    if (!t && bilan && / explos\w* /.test(U)) t = { type: 'humanitaire', g: 3 };
    if (!t) return q;
    const combat = t.type === 'attaque'; if (combat && !m && (catastrophe && !present(U, ARME_DITE) && !present(U, SENSIBLE_VISE) || present(U, AUTRE_MORT) && !present(U, ENGINS_DITS))) return q;
    if (combat && !/ bombes? /.test(U) && (present(U, CUMUL) && !present(U, RECORD) || RE_MASSE.test(U))) return q;
    if (combat && LONGUE.test(U)) return q;
    let g = t.g + bonus; if (present(debut, INCERTAIN)) g -= 2; if (question) g -= 1;   // un doute qui vient après le fait ne l'efface pas
    return g > 1 && g > q.g ? { g, type: combat && !m && !guerre && fortuit(U) ? 'humanitaire' : t.type } : q;
  }
  const juge = (it, src) => src && src.etranger && it.f ? graviteTraduite(it.f, it.h, it.c, it.p) : gravite(it.t, it.h, it.c);
  /* Un média ukrainien ou iranien ne nomme pas toujours son pays : « l'armée russe a détruit un garage » se passe chez lui. */
  const CHEZ_LUI = { suspilne: ['UA', 'RU'], pravda_ua: ['UA', 'RU'], ukrinform: ['UA', 'RU'], interfax_ua: ['UA', 'RU'], irna: ['IR', 'US', 'IL'], isna: ['IR', 'US', 'IL'], tabnak: ['IR', 'US', 'IL'], iranintl: ['IR', 'US', 'IL'], iranwire: ['IR', 'US', 'IL'] };
  /* « 39 terroristes parrainés par l'Inde tués », écrit un journal pakistanais : l'Inde est le parrain désigné, et non le lieu.
     La règle ne vaut pas pour un pays qui combat loin de chez lui : un site russe écrit « des forces soutenues par Washington » à propos de la Syrie. « Pro-X » n'y figure pas : « des hommes pro-Maduro » agissent au Venezuela. */
  const PARRAIN = / (?:parraine|soutenu|finance|arme|appuye|sponsorise|commandite|manipule)e?s? par (?:l'|(?:le|la|les|des) )?[a-z-]+| mandataires (?:de l'|de la |du |des |de )[a-z-]+/g;
  const AMERIQUE = mots("new york|manhattan|brooklyn|los angeles|texas|floride|californie|miami|mar-a-lago|chicago|us navy");

  /* ---------- ANALYSE D'UN ARTICLE ---------- */
  const NIGER_PAYS = mots("borders? with niger(?! state)|nigeria-niger|niger-nigeria|niger republic|republic of niger|nigerien\\w*|niamey|tiani|agadez|aes|sahel");
  function analyser(titre, resume, source) {
    const src = source || {};
    const T = norm(titre), R = norm(resume);
    const hors = horsSujet(titre, T);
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
    if (src.etranger) {
      if (present(T, AMERIQUE) && !poids.US) { poids.US = 3; zones[16] = (zones[16] || 0) + 3; }
      const q = CHEZ_LUI[src.id], cites = Object.keys(poids); if (q && !poids[q[0]] && cites.every(k => q.includes(k))) { poids[q[0]] = Math.max(.5, ...Object.values(poids)) + .5; const z = PAYS[q[0]].zone; zones[z] = (zones[z] || 0) + poids[q[0]]; }
      if (src.local && PAYS[src.pays] && !FRAPPENT_LOIN.includes(src.pays) && cites.length && !poids[src.pays] && !present(T, AMERIQUE) && !RE_US.test(titre || '')) { const sans = T.replace(PARRAIN, ' '); if (sans !== T && !cites.some(k => compte(sans, PAYS[k].re))) { const z = PAYS[src.pays].zone; poids[src.pays] = Math.max(...Object.values(poids)) + .5; zones[z] = (zones[z] || 0) + poids[src.pays]; } }
    }
    // Le site officiel d'un État parle toujours de cet État, même quand son titre ne cite que le pays visité.
    if (src.type === 'Source officielle' && src.local && PAYS[src.pays]) { const max = Math.max(0, ...Object.values(poids)), z = PAYS[src.pays].zone, plus = max + .5 - (poids[src.pays] || 0); if (plus > 0) { poids[src.pays] = max + .5; zones[z] = (zones[z] || 0) + plus; } }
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

    const { g, type } = src.etranger ? graviteTraduite(titre, theme, conflits, pays) : gravite(titre, theme, conflits);
    return { pays, zone, theme, conflits, type, g, hors };
  }

  /* ---------- REPRISES : un même fait rapporté par plusieurs sources ---------- */
  const VIDES = new Set('avec dans pour plus sans sous leur leurs cette entre apres avant contre selon depuis pendant vers chez dont tout tous elle elles nous vous sont etre avoir fait faire mais comme aussi deux trois ainsi encore autre autres nouveau nouvelle nouveaux the and for with from that this have has been will after over into amid says said their they more than about against news live update video photos what when where which while also first new year years people president government minister ministre gouvernement dit annonce during between under could would'.split(' '));
  function empreinte(titre) {
    const out = new Set();
    for (const m of norm(titre).trim().split(/[\s']+/)) { if ((m.length > 3 || /^\d{2,}$/.test(m)) && !VIDES.has(m)) out.add(m.slice(0, 6)); }
    return [...out];
  }
  // Les noms de pays rapprochent trop de titres pour compter comme un indice.
  const RADICAUX_PAYS = new Set(), NOMS_PAYS = new Set();   // le second ne contient ni villes ni dirigeants
  LISTE_PAYS.forEach(p => { const n = empreinte(p.nom); n.concat(empreinte(p.formes.replace(/\\w\*|[\\?()|:]/g, ' '))).forEach(m => { RADICAUX_PAYS.add(m); if (n.some(x => x.slice(0, 4) === m.slice(0, 4))) NOMS_PAYS.add(m); }); });
  /* Combien de personnes un titre évoque-t-il (tués, otages, combattants…) ? Un même nombre, au même endroit et à quelques heures près,
     désigne presque toujours le même fait, même quand les médias le racontent avec d'autres mots. */
  const RE_GENS = new RegExp("(?<![a-z0-9-])" + N + "\\s+(?:[a-z'-]+\\s+){0,3}?(?:" + VICTIMES + "|" + COMBATTANTS + "|morts?|tues?|tuees?|dead|killed|victim\\w*|hostages?|enlev\\w*|kidnap\\w*|abduct\\w*|libere\\w*|freed|released|rescued|ressortissants?|nationals|personnes|people|enfants|children|femmes|women|mineurs?|miners|migrants?|membres|members)(?![a-z0-9])", 'g');
  const VIOLENCES = new Set(['attaque', 'operation', 'otages']);
  function effectifs(titre) {
    const out = new Set(), t = milliers(norm(titre));
    for (const re of [RE_GENS].concat(RE_MORTS.map(r => new RegExp(r.source, 'g')))) for (const m of t.matchAll(re)) { const v = NOMBRES[m[1]] || +m[1]; if (v >= 3 && !(v > 1900 && v < 2100)) out.add(v); }
    return out;
  }
  /* Les noms propres d'un titre, hors pays et acteurs : au Sahel, deux mêmes localités (« Dogofri », « Tonka ») trahissent le même fait. */
  const ACTEURS = new Set(empreinte("etat islamique africa corps armee armees forces operation groupe jnim gsim eigs fama aqmi front liberation azawad confederation alliance sahel president general capitaine colonel ministre amnesty human rights watch reporters nations unies opinion bilan drones frappes attaque attaques mine terroristes"));
  const noms = titre => { const out = new Set(); for (const m of String(titre).replace(/[’‘]/g, "'").matchAll(/(?<![\p{L}])\p{Lu}[\p{L}-]{3,}/gu)) for (const e of empreinte(m[0])) if (!NOMS_PAYS.has(e) && !ACTEURS.has(e)) out.add(e); return out; };
  /* Vocabulaire commun à toutes les attaques : « des hommes armés tuent » ou « une frappe de drone fait 17 morts » ne désigne aucun fait en particulier. */
  const COURANTS = new Set(empreinte("lors suite alors pendant selon contre hommes armes gunmen armed tuent tuer tuees tues morts mort dead deadly meurtriere killed kills blesses blessed blessent injured wounded victimes personnes people civils civilians enfants children femmes soldats soldiers troops troupes militaires military armee army forces force attaque attaquent attack attacks frappe frappes frappent strike strikes drone drones missiles missile raid explosion bombardement enlevent enlevees kidnapped abducted lancent lance launch launches nouvelle nouveau nouvelles autre moins plusieurs dizaines dozens least groupe group defense droits rights officiel official officials responsables autorites region province nord sud est ouest centre north south east west central ville village villages city town jours heures dernieres terroristes terrorists operation operations revendique revendiquent claims annonce affirme affirment declare presume presumee"));
  /* Deux sommets se ressemblent toujours : on regarde quelle organisation se réunit. */
  const GENERIQUES = new Set(empreinte("sommet summit conference session ordinaire extraordinaire chefs etat etats reunion meeting"));
  const ORGANISATIONS = [['aes', "aes|alliance des etats du sahel|confederation des etats du sahel|alliance of sahel states"], ['omvs', "omvs"], ['cedeao', "cedeao|ecowas"], ['uemoa', "uemoa|waemu"], ['ua', "union africaine|african union"], ['ue', "union europeenne|european union"], ['otan', "otan|nato"]].map(([k, re]) => [k, mots(re)]);
  /* « Plus de 40 morts », puis « 43 morts » : le premier chiffre est un plancher. */
  const RE_PLANCHER = new RegExp("(?:plus de|more than|over|au moins|at least) (" + NB + ")(?![a-z0-9%])", 'g');
  function plancher(titre) { let v = 0; for (const m of milliers(norm(titre)).matchAll(RE_PLANCHER)) v = Math.max(v, NOMBRES[m[1]] || +m[1]); return v; }
  /* ---------- MÊME FAIT, AUTRE TITRE ----------
     Un titre ne suffit pas toujours : « des dizaines de civils tués dans l'est », puis « 30 morts près de Fada N'Gourma ». Pour les faits de violence,
     on compare donc aussi le résumé : le lieu, le bilan et la date du fait. */
  const sansAccent = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'");
  const HORS_LIEUX = new Set(sansAccent("afp reuters rfi bbc cnn msf onu oms ocha hcr unicef amnesty international human rights watch médecins sans frontières nations unies union africaine européenne press associated anadolu tass xinhua ria studio tamani radio okapi noël christmas lundi mardi mercredi jeudi vendredi samedi dimanche monday tuesday wednesday thursday friday saturday sunday janvier février mars avril mai juin juillet août septembre octobre novembre décembre january february march april june july august september october november december état state islamique africa corps jnim gsim eigs iswap boko haram fama fds vdp codeco monusco rdc frn afc fardc idf ispr cgri irgc sahel hezbollah houthis houthi hamas taliban daech conseil sécurité défense ministère armée forces armées al-qaida al-qaeda qaida qaeda al-nusra nusrat ansar dine islam muslimin aqmi fla acled ong aes cedeao ecowas azawad état-major dougoukoloko centre-nord aib amap bir anp apa assimi sadio camara").split(' ').map(m => m.slice(0, 6)));
  /* Noms propres d'un texte, sans les mots qu'on lit ailleurs en minuscules (débuts de phrase, titres anglais à majuscules). */
  const LIEUX_LOIN = new Set(empreinte("ouagadougou bamako niamey traore goita tiani tchiani"));   // les villes de l'AES restent des lieux utiles, pas les capitales ni les dirigeants
  LISTE_PAYS.forEach(p => { if (!AES.includes(p.code)) empreinte(p.nom + ' ' + p.formes.replace(/\\w\*|[\\?()|:]/g, ' ')).forEach(m => LIEUX_LOIN.add(m)); });
  ['bank', 'west'].forEach(m => LIEUX_LOIN.delete(m));   // « West Bank » faisait disparaître Bankass
  const jugesLoin = new Map(), loin = e => { if (!jugesLoin.has(e)) jugesLoin.set(e, [...LIEUX_LOIN, ...NOMS_PAYS].some(m => m === e || m.length > 3 && e.startsWith(m))); return jugesLoin.get(e); };
  const nomsDe = (texte, courants) => { const out = new Set(); for (const m of sansAccent(texte).matchAll(/(?<![A-Za-z])[A-Z][A-Za-z-]{2,}/g)) { const w = m[0].toLowerCase(), e = w.slice(0, 6); if (!courants.has(w) && !HORS_LIEUX.has(e) && !loin(e)) out.add(e); } return out; };
  const RANG_MOIS = {}; MOIS_MOTS.split('|').forEach(m => RANG_MOIS[m] = ['ja', 'f', 'mar', 'av|ap', 'ma[iy]', 'juin|june', 'juil|july', 'ao|au', 's', 'o', 'n', 'd'].findIndex(r => new RegExp('^(?:' + r + ')').test(m)) + 1);
  // La date du fait est récente : au-delà de dix jours, c'est le rappel d'un événement passé.
  const RE_DATES = new RegExp("(?<!\\d)(\\d{1,2})(?:er|st|nd|rd|th)?(?: au (\\d{1,2}))? (" + MOIS_MOTS + ")(?![a-z])|(" + MOIS_MOTS + ") (\\d{1,2})(?!\\d)", 'g');
  function datesDe(t, ms, avec) {
    const out = new Set(), pub = new Date(ms).getUTCDate();
    for (const m of t.matchAll(RE_DATES)) for (const j of [m[1], m[2], m[5]]) if (j && (avec || +j !== pub)) { const mo = RANG_MOIS[m[3] || m[4]], u = new Date(ms), dd = (Date.UTC(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()) - Date.UTC(u.getUTCFullYear() - (mo > u.getUTCMonth() + 2 ? 1 : 0), mo - 1, +j)) / JOUR; if (dd >= 0 && dd <= 10) out.add(+j + '/' + mo); }
    return out;
  }
  /* Qui frappe ? « Frappes russes », « Israeli strikes » : deux auteurs différents, deux faits différents. */
  const COUPS = "(?:attaques?|frappes?|bombardements?|raids?|tirs?|missiles?|drones?|bombes?|offensives?)", RE_AUTEUR = [new RegExp(" " + COUPS + "((?: (?:de|des|d'|par|aerien(?:ne)?s?|nocturnes?|massives?|" + COUPS + "))*) ([a-z-]+)", 'g'), / ([a-z-]+) (?:air |drone |missile |military |army )*(?:attacks?|strikes?|raids?|shelling|bombing|bombardment|airstrikes?|drones?|missiles?)(?![a-z])/g];
  const RE_ADJECTIF = /^(?:russ|ukrain|israel|americain|us$|american|saoud|saudi|iran|turc|turqu|turkish|pakistan|afghan|soudan|sudanese|syrien|syrian|chino|chinese|thai|camb|rwand|houth)/;
  function auteurs(T) {
    const out = new Set(); RE_AUTEUR.forEach((re, k) => { for (const m of T.matchAll(re)) { const w = m[k ? 1 : 2]; if (RE_ADJECTIF.test(w)) out.add(w.slice(0, 4).replace('turk', 'turq').replace('turc', 'turq').replace('saud', 'saou').replace('suda', 'soud').replace('us', 'amer')); } });
    return out;
  }
  /* Où frappe-t-on ? « En Afghanistan » et « dans le nord du Pakistan » : deux frappes croisées, et non une seule. */
  const CIBLES_PAYS = LISTE_PAYS.map(p => [p.code, new RegExp(" (?:en|au|aux|sur|contre|dans (?:le|la|l'|les) ?(?:[a-z-]+ )?(?:du|de|des)|(?:nord|sud|est|ouest|centre)(?:-est|-ouest)? (?:du|de|des)) (?:le |la |les |l')?" + norm(p.nom).trim().replace(/[^a-z' -]/g, '') + "(?![a-z])")]);
  const cible = (T, pays) => { const l = CIBLES_PAYS.filter(([c, re]) => pays.includes(c) && re.test(T)).map(([c]) => c); return l.length === 1 ? l[0] : ''; };
  const croisees = (x, y, px, py) => x && y && x !== y && py.includes(x) && px.includes(y);
  const RE_PLURIEL = / (?:attaques|frappes|bombardements|raids|tirs|missiles|strikes|attacks|airstrikes|raids) /, RE_VAGUE = /(?:dizaines|dozens|scores) (?:de |d'|of )?/, RE_DIRECT = / (?:en direct|live|en bref|in brief|revue de presse|ce qu'il faut savoir|what to know) /;
  /* Civils, soldats, terroristes : deux titres qui comptent des morts différents ne racontent pas la même attaque. */
  const CAT = [mots("civils?|civilians?|villageois|villagers?|commercants?|habitants|eleveurs?|passagers"), mots("soldats?|soldiers?|militaires?|troops|gendarmes?|policiers?|vdp|volontaires?|suppletifs?"), mots("terroristes?|terrorists?|jihadistes?|djihadistes?|combattants?|bandits?|insurges|militants?")];
  // « Attaque de bandits », « des terroristes tuent » : ce sont les auteurs, et non les victimes.
  const COMBAT = "(?:terroristes?|terrorists?|jihadistes?|djihadistes?|combattants?|bandits?|insurges|militants?)", RE_BOURREAUX = new RegExp("(?<=[ '])(?:(?:attaques?|embuscades?|assauts?|par|by) (?:(?:de|des|d'|les|the|presumes?|suspected|armed|groupes?|un|une|deux) )*" + COMBAT + "|" + COMBAT + " (?:attacks?|raids?|ambush)|" + COMBAT + " (?:\\S+ ){0,2}?(?:tuent|tue|kill|kills|attaquent|attack|abattent|massacrent|enlevent|abduct))(?![a-z])", 'g');
  // « 28 deaths », « puts the toll at 28 », « bilan porté à 28 » : le nombre suit ou précède un mot que RE_GENS ne lit pas.
  const bilanDit = t => [...milliers(t).matchAll(/ (\d{2,3}) deaths? | (?:death )?(?:toll|bilan)(?: [a-z]+)? (?:at|to|a) (\d{2,3})(?!\d)/g)].map(m => +(m[1] || m[2]));
  const cat = T => { const V_ = T.replace(RE_BOURREAUX, ' '); return CAT.map((re, k) => present(V_, re) ? k : -1).filter(k => k >= 0); };
  function fichesFaits(items) {
    const courants = new Set(); items.forEach(it => { for (const m of sansAccent(it.titre + ' ' + (it.r || '')).matchAll(/(?<![A-Za-z'-])[a-z]{3,}/g)) courants.add(m[0]); });
    const F = []; items.forEach((it, i) => {
      if (!VIOLENCES.has(it.y)) return;
      const T = norm(it.titre), R = norm(it.r || ''); if (RE_DIRECT.test(T)) return;
      const m = morts(T);
      F.push({ i, d: it.d, p: it.p || [], y: it.y, T, m, vague: RE_VAGUE.test(T) && m === 20, nt: nomsDe(it.titre, courants), n: nomsDe(it.titre + ' . ' + (it.r || ''), courants), gt: effectifs(it.titre), g: new Set([...effectifs(it.titre), ...effectifs(it.r || ''), ...bilanDit(T + ' . ' + R)]), somme: present(T, CUMUL) || / (?:so far|this month|this week|ce mois|cette semaine|en (?:\w+ )?jours|in (?:\w+ )?days) /.test(T), j: datesDe(T + R, it.d), j0: datesDe(T + R, it.d, true), sahel: a(it.p || [], ...AES), a: auteurs(T), o: cible(T, it.p || []), cv: cat(T), pl: RE_PLURIEL.test(T) });
    });
    return F.sort((x, y) => x.d - y.d);
  }
  const partage = (u, v) => [...u].some(e => v.has(e)), absents = (u, v) => [...u.nt].filter(e => !v.n.has(e)).length;
  const seCroisent = (x, y) => x.a.size && y.a.size && !partage(x.a, y.a) || croisees(x.o, y.o, x.p, y.p);
  /* Deux dépêches qui ne peuvent pas raconter le même fait : autres auteurs, frappes croisées, autres victimes, ou un lieu que l'autre ignore.
     Au Sahel, un seul lieu étranger de chaque côté suffit : mieux vaut deux lignes pour une attaque qu'une ligne pour deux. */
  function sOpposent(x, y) {
    if (x.T === y.T) return false;
    if (seCroisent(x, y)) return true;
    if (x.m && y.m && x.cv.length && y.cv.length && !x.cv.some(k => y.cv.includes(k))) return true;
    const u = absents(x, y), v = absents(y, x);
    return !!(u && v) && (u === x.nt.size && v === y.nt.size || x.sahel && y.sahel && !partage(x.nt, y.nt));
  }
  function memesFaits(items, F = fichesFaits(items)) {
    const freq = new Map(); F.forEach(f => f.n.forEach(e => freq.set(e, (freq.get(e) || 0) + 1)));
    const paires = [];
    for (let b = 1; b < F.length; b++) for (let a_ = b - 1; a_ >= 0; a_--) {
      const x = F[a_], y = F[b], ecart = y.d - x.d; if (ecart > 96 * HEURE) break;
      const memes = x.p.filter(p => y.p.includes(p)).length; if (!memes) continue;
      if (sOpposent(x, y)) continue;
      const lieux = [...x.n].filter(e => y.n.has(e) && freq.get(e) <= 40), egaux = [...x.g].filter(v => y.g.has(v)), net = Math.max(0, ...egaux.filter(v => v > 10 && v % 10));
      // Un bilan « vague » (« des dizaines ») s'accorde avec tout nombre d'au moins vingt ; un bilan qui monte dans les 24 heures, avec le précédent.
      const accord = x.m && y.m && (x.m === y.m || (x.vague && y.m >= 20) || (y.vague && x.m >= 20) || (ecart <= 24 * HEURE && y.m > x.m && y.m <= x.m * 1.6)), // Au Sahel, seuls les titres comptent : un résumé rappelle souvent le bilan de l'attaque précédente.
        contraire = x.m && y.m && !accord && (x.sahel || y.sahel ? !partage(x.gt, y.gt) : !egaux.length || absents(x, y) || absents(y, x));
      const jours = partage(x.j0, y.j);   // paru le jour même, puis rappelé le lendemain
      let regle = '';
      if (ecart <= 40 * HEURE && x.T === y.T) regle = 'titre';
      else if (contraire) { /* deux bilans qui s'opposent : deux faits, sauf la vague nationale ci-dessous */ }
      else if (net && lieux.length) regle = 'bilan+lieu';
      else if (ecart > 40 * HEURE) continue;
      else if (net && ecart <= 24 * HEURE && (net > 30 || x.gt.has(net) && y.gt.has(net) || (x.gt.has(net) || y.gt.has(net)) && (memes > 1 || x.a.size && y.a.size))) regle = 'bilan';
      else if (jours && lieux.some(e => x.nt.has(e) || y.nt.has(e))) regle = 'lieu+date';
      else if (lieux.length > 1 && (accord || egaux.length && lieux.some(e => x.nt.has(e) && y.nt.has(e)))) regle = 'lieux+bilan';
      // Le bilan national d'une même journée monte d'heure en heure : même auteur, même pays visé, aucun lieu précis.
      if (!regle && !x.somme && !y.somme && x.m >= 3 && y.m >= x.m && x.a.size && y.a.size && memes > 1 && x.pl && y.pl && !x.nt.size && !y.nt.size && Math.floor(x.d / JOUR + 1 / 12) === Math.floor(y.d / JOUR + 1 / 12)) regle = 'vague';
      if (regle) paires.push([x.i, y.i, regle, lieux.join('+'), net]);
    }
    return paires;
  }
  /* ---------- UNE VISITE, UN SEUL FAIT ----------
     La visite du général Chanegriha à Niamey (25 et 26/12/2026) occupait dix lignes : « un partenariat renforcé », « Tiani reçoit… », « à Kafra… ». Deux dépêches sur une visite
     n'en font qu'une si elles citent les deux mêmes pays et le même visiteur, ou la même fonction, en trois jours au plus. Un autre nom, une autre date ou un autre pays d'accueil les sépare. */
  const RENCONTRE = mots("visites?|visits?|visited|visiting|recoit|recoivent|recue?s?|receives?|received|audience|delegation|s'est rendue?|echanges entre|entretiens?|s'est entretenue?");
  const FONCTIONS = [['defense', "chef d'etat-? ?major|chief of (?:general )?staff|army chief|ministre (?:(?!affaires|homologue)\\S+ ){0,9}?defense|(?:defen[cs]e) minister"], ['diplomatie', "(?:ministre|ministres|chef|chefs) (?:(?!defense|homologue)\\S+ ){0,3}?(?:affaires etrangeres|diplomatie)|foreign ministers?"], ['ambassade', "ambassad(?:eur|rice)s?|ambassadors?"], ['gouvernement', "premier ministre|prime minister"], ['energie', "ministre (?:(?!affaires|defense)\\S+ ){0,6}?(?:energie|hydrocarbures|mines|petrole)|(?:energy|oil) minister"]].map(([k, re]) => [k, mots(re)]);
  const ARMEES = mots("cooperation militaire|military cooperation|forces armees"), MOIS_VISITE = MOIS_MOTS + "|dec|janv|fevr|sept|oct|nov", RE_JOUR = new RegExp("(?<!\\d)(\\d{1,2})(?:er|st|nd|rd|th)? (" + MOIS_VISITE + ")(?![a-z])|(?<![a-z])(" + MOIS_VISITE + ") (\\d{1,2})(?!\\d)", 'g');
  const TITRES_CIVILS = "(?:[Gg]eneral|GENERAL|[Cc]olonel|[Aa]miral|[Mm]inistre|MINISTRE|[Mm]inister|[Aa]mbassadeur|[Aa]mbassador|[Pp]resident|M\\.|Mme)", SUITE_NOM = "([A-Z][A-Za-z'-]+(?: [A-Z][A-Za-z'-]+){0,3})";
  const RE_PERSONNE = [new RegExp(TITRES_CIVILS + "(?: d'[Aa]rmee| de [Cc]orps d'[Aa]rmee| de [Dd]ivision| de [Bb]rigade| [Mm]ajor)?,? " + SUITE_NOM, 'g'), new RegExp("[Mm]ini(?:stre|ster)[^.;]{0,90}?, ([A-Z][a-z'-]+(?: [A-Z][A-Za-z'-]+){1,2})(?= ?[,.;]| a | est )", 'g')];
  const PAS_UN_NOM = new Set("delegue deleguee affaires etrangeres defense nationale national etat major armee chef ministre president general son excellence republique conseil gouvernement securite energie mines hydrocarbures interieur".split(' '));
  const personnes = texte => { const out = new Set(), t = sansAccent(texte); for (const re of RE_PERSONNE) for (const m of t.matchAll(re)) { const w = m[1].toLowerCase().replace(/'s$/, '').split(' '), nom = w[w.length - 1]; if (nom.length > 2 && !w.some(x => PAS_UN_NOM.has(x) || loin(x.slice(0, 6)))) out.add(nom); } return [...out]; };
  // « Chanegriha » et « Chengriha » : deux façons d'écrire le même nom.
  function ecartNoms(u, v) { let l = [...Array(v.length + 1).keys()]; for (let i = 1; i <= u.length; i++) { const n = [i]; for (let j = 1; j <= v.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (u[i - 1] !== v[j - 1])); l = n; } return l[v.length]; }
  const memeNom = (u, v) => u === v || u.length > 7 && v.length > 7 && u.slice(0, 2) === v.slice(0, 2) && ecartNoms(u, v) <= 2;
  function ficheVisite(it, i) {
    if (it.y || (it.p || []).length !== 2) return null;
    const T = norm(it.titre), X = T + ' . ' + norm(it.r || ''); if (!present(X, RENCONTRE)) return null;
    const jour = Math.floor(it.d / JOUR), an = new Date(it.d).getUTCFullYear(), dits = [...X.matchAll(RE_JOUR)].map(m => { const mo = ['ja', 'f', 'mar', 'av|ap', 'ma[iy]', 'juin|june', 'juil|july', 'ao|au', 's', 'o', 'n', 'd'].findIndex(q => new RegExp('^(?:' + q + ')').test(m[2] || m[3])), j = Date.UTC(an, mo, +(m[1] || m[4])) / JOUR; return j > jour + 200 ? Date.UTC(an - 1, mo, +(m[1] || m[4])) / JOUR : j; });
    const jours = dits.filter(j => j <= jour && jour - j <= 4); if (dits.length && !jours.length) return null;   // le rappel d'une visite plus ancienne
    const de = t => FONCTIONS.filter(([, re]) => present(t, re)).map(([k]) => k), chez = t => { const l = it.p.filter(c => PAYS[c] && [...t.matchAll(/ (?:a|au|aux|en|in|to) (\S+)/g)].some(m => present(' ' + m[1] + ' ', PAYS[c].re))); return l.length === 1 ? l[0] : ''; };
    const f = { i, d: it.d, p: it.p.slice().sort().join(), noms: personnes(it.titre + ' . ' + (it.r || '')), f: de(T).length ? de(T) : de(X), jours, jour: jours.length ? jours : [jour], hote: chez(T) || chez(X), armees: present(X, ARMEES) };
    // Le titre doit parler de la visite (« reçoit », « le général X à Niamey »), ou le résumé en donner le jour : sinon, ce n'est qu'une déclaration faite le même jour.
    const dit = present(T, RENCONTRE) || jours.length || chez(T) && (de(T).length || f.noms.some(n => T.includes(' ' + n + ' ')));
    return dit && (f.noms.length || f.f.length || f.armees) ? f : null;
  }
  const nomsCommuns = (x, y) => x.noms.filter(u => y.noms.some(v => memeNom(u, v))).length;
  const autreVisite = (x, y) => x.p !== y.p || Math.abs(x.d - y.d) > 72 * HEURE || !!(x.hote && y.hote && x.hote !== y.hote) || !!(x.noms.length && y.noms.length && !nomsCommuns(x, y)) || !!(x.jours.length && y.jours.length && !x.jours.some(u => y.jours.some(v => Math.abs(u - v) <= 1)));
  function memeVisite(x, y) {
    if (autreVisite(x, y)) return false;
    const n = nomsCommuns(x, y), role = x.f.some(k => y.f.includes(k)), militaire = q => q.armees || q.f.includes('defense');
    if (x.f.length && y.f.length && !role || n < x.noms.length && n < y.noms.length) return false;   // chacun nomme quelqu'un que l'autre ignore
    return !!n || role || militaire(x) && militaire(y) && x.jour.some(u => y.jour.includes(u));
  }
  function grouper(items) {
    // items : {titre, r (résumé), d (ms), s (source), p (pays), c (conflits), y (type de fait)} ; renvoie pour chacun {k: groupe, n: sources distinctes}
    const ordre = items.map((_, i) => i).sort((x, y) => items[x].d - items[y].d);
    const mots_ = items.map(it => empreinte(it.titre)), gens = items.map(it => it.y ? effectifs(it.titre) : new Set()), lieux = items.map(it => it.y && a(it.p || [], ...AES) ? noms(it.titre) : new Set());
    const freq = new Map(); mots_.forEach(l => l.forEach(m => freq.set(m, (freq.get(m) || 0) + 1)));
    const index = new Map(), groupe = new Array(items.length).fill(-1), membres = [];
    const FENETRE = 40 * HEURE, LARGE = 60 * HEURE;
    // Seuls comptent ici les pays écrits dans le titre : une dépêche locale reçoit sinon son propre pays d'office.
    const nommes = items.map(it => { const T = norm(it.titre); return (it.p || []).filter(c => PAYS[c] && present(T, PAYS[c].re)); });
    const duos = items.map(it => { const T = norm(it.titre), acte = it.y === 'rupture' && (T.match(/ (?:postes-)?front(?:iere|alier)|border/) || T.match(/ expuls| expel| rappel| recall| romp| rupture| sever/) || [])[0]; if (!acte) return []; return LISTE_PAYS.filter(p => present(T, p.re)).map(p => ({ expel: 'expuls', recall: 'rappel' }[acte.trim()] || (/front|border/.test(acte) ? 'frontiere' : acte.trim())) + p.code); });
    const orgas = items.map(it => { const T = norm(it.titre); return ORGANISATIONS.filter(([, re]) => present(T, re)).map(([k]) => k); }), bas = items.map(it => it.y ? plancher(it.titre) : 0);
    const propres = items.map(it => it.y ? noms(it.titre) : new Set()), ou = items.map(it => it.y ? cible(norm(it.titre), it.p || []) : ''), qui = items.map(it => it.y ? auteurs(norm(it.titre)) : new Set());
    const commun = (x, y) => (x || []).some(v => (y || []).includes(v)), ponts = [];
    for (const i of ordre) {
      const l = mots_[i], vus = new Map();
      if (l.length >= 3) for (const m of l) {
        const f = freq.get(m); if (f > 400) continue;
        for (const j of index.get(m) || []) if (items[i].d - items[j].d <= (lieux[i].size > 1 ? LARGE : FENETRE)) vus.set(j, (vus.get(j) || 0) + 1);
      }
      let choix = -1, score = 0;
      for (const [j, n] of vus) {
        const eux = mots_[j], part = l.filter(m => eux.includes(m)), ecart = items[i].d - items[j].d; let s = 0;
        const cites = nommes[i].length && nommes[j].length && !commun(nommes[i], nommes[j]), memes = (items[i].p || []).filter(v => (items[j].p || []).includes(v)).length, conflit = commun(items[i].c, items[j].c);
        // Deux titres qui citent des pays sans rapport ne racontent pas le même fait, même s'ils partagent un chiffre et des mots de guerre.
        const violents = VIOLENCES.has(items[i].y) && VIOLENCES.has(items[j].y), sahel = violents && a(items[i].p || [], ...AES) && a(items[j].p || [], ...AES);
        if (cites && !memes && (!conflit || sahel) || membres[groupe[j]].some(k => croisees(ou[i], ou[k], items[i].p || [], items[k].p || []))) continue;
        // Deux auteurs différents, deux faits, sauf si les titres partagent un nom propre : la même tour de Riyad, le même pont.
        if (qui[i].size && qui[j].size && !partage(qui[i], qui[j]) && ![...propres[i]].some(m => propres[j].has(m) && !HORS_LIEUX.has(m.slice(0, 6)))) continue;
        // Au Burkina Faso, au Mali et au Niger, deux attaques situées en deux lieux différents restent séparées, quel que soit leur bilan.
        if (sahel && lieux[i].size && lieux[j].size && !partage(lieux[i], lieux[j])) continue;
        if (orgas[i].length && orgas[j].length && !commun(orgas[i], orgas[j])) continue;
        let max = Math.max(0, ...[...gens[i]].filter(v => gens[j].has(v)));
        const opposes = propres[i].size && propres[j].size && ![...propres[i]].some(m => propres[j].has(m));
        if (!max && !opposes && (propres[i].size && propres[j].size || part.filter(m => !RADICAUX_PAYS.has(m)).length >= 2)) for (const [x, y] of [[i, j], [j, i]]) if (bas[x] >= 20 && gens[x].has(bas[x])) for (const v of gens[y]) if (v > bas[x] && v <= bas[x] * 1.15) max = bas[x];
        // Pour deux faits de violence, il faut un indice propre : un lieu, un nom, le même nombre de personnes ou deux pays en commun.
        const propre_ = part.some(m => !COURANTS.has(m) && !NOMS_PAYS.has(m)) || max || memes > 1 || (n / (l.length + eux.length - n) >= .75 && !opposes && !(gens[i].size && gens[j].size));
        // Il faut aussi des mots rares en commun, sinon « attaque Mali armée » rapprocherait tout.
        if (n >= 3 && ecart <= FENETRE && (!violents || propre_) && part.filter(m => freq.get(m) <= 60 && (!GENERIQUES.has(m) || commun(orgas[i], orgas[j]))).length >= 2) {
          const r = n / Math.min(l.length, eux.length), u = n / (l.length + eux.length - n);
          if (r >= 0.5 && u >= 0.33) s = r;
        }
        if (!s && items[i].y && items[j].y && (memes || conflit)) {
          const otages = items[i].y === 'otages' && items[j].y === 'otages';
          // Deux pays en commun (« Alger remet six Chinois ») valent un indice de plus.
          const indices = part.filter(m => !RADICAUX_PAYS.has(m)).length + (memes > 1 ? 1 : 0);
          if (max && indices >= (max >= 10 || (otages && max >= 5) ? 1 : 2) && ecart <= (max >= 10 ? 40 : 24) * HEURE) s = .45 + indices / 100;
          // Deux bilans différents au même endroit peuvent être deux faits : on ne les rapproche pas.
          const ici = [...lieux[i]].filter(m => lieux[j].has(m) && freq.get(m) <= 40).length;
          if (!s && ici >= 2 && (max || !gens[i].size || !gens[j].size)) s = .4 + ici / 100;
        }
        // Deux ruptures entre les deux mêmes pays en moins de deux jours : une frontière ne ferme pas deux fois.
        if (ecart <= FENETRE && duos[i].filter(c => duos[j].includes(c)).length > 1) s = .95;
        // Un titre qui rejoint deux groupes par le même bilan et deux mots propres les rapproche ; la vérification a lieu plus bas.
        if (max && items[i].y && items[j].y && (memes || conflit) && ecart <= 24 * HEURE && part.filter(m => !COURANTS.has(m) && !NOMS_PAYS.has(m)).length >= 2) ponts.push([i, j]);
        if (s > score) { score = s; choix = j; }
      }
      if (choix >= 0) { groupe[i] = groupe[choix]; membres[groupe[i]].push(i); }
      else { groupe[i] = membres.length; membres.push([i]); }
      for (const m of l) { if (!index.has(m)) index.set(m, []); index.get(m).push(i); }
    }
    const chef = membres.map((_, k) => k), tete = k => { while (chef[k] !== k) k = chef[k]; return k; };
    /* « Quatre morts à Zaporijia, le pont de Crimée visé » : un titre qui cite deux faits ne prouve pas qu'ils n'en font qu'un.
       Ces titres mis à part, il faut donc encore deux titres, un de chaque côté, qui partagent deux mots propres au fait. */
    const distinctif = m => !COURANTS.has(m) && !NOMS_PAYS.has(m), reunis = k => membres.flatMap((l, q) => tete(q) === k ? l : []);
    const memeFait = (x, y) => {
      const lien = new Set(ponts.filter(([i, j]) => { const p = tete(groupe[i]), q = tete(groupe[j]); return p === x && q === y || p === y && q === x; }).flat());
      const u = reunis(x).filter(i => !lien.has(i)), v = reunis(y).filter(i => !lien.has(i));
      return !u.length || !v.length || u.some(i => v.some(j => { const n = mots_[i].filter(m => distinctif(m) && mots_[j].includes(m)).length; return n >= 2 || n && (!VIOLENCES.has(items[i].y) || !VIOLENCES.has(items[j].y) || [...gens[i]].some(k => gens[j].has(k))); }));
    };
    for (const [i, j] of ponts) { const x = tete(groupe[i]), y = tete(groupe[j]); if (x !== y && memeFait(x, y)) chef[Math.max(x, y)] = Math.min(x, y); }
    // Une dépêche floue ne doit pas servir de pont entre deux faits qui s'opposent.
    const F = fichesFaits(items), fiche = new Map(F.map(f => [f.i, f])), fiches = k => reunis(k).map(i => fiche.get(i)).filter(Boolean);
    for (const [i, j, regle] of memesFaits(items, F)) { const x = tete(groupe[i]), y = tete(groupe[j]); if (x === y) continue; if (regle !== 'vague') { const v = fiches(y); if (fiches(x).some(p => v.some(q => p.sahel && q.sahel ? sOpposent(p, q) : seCroisent(p, q)))) continue; } chef[Math.max(x, y)] = Math.min(x, y); }
    // Les visites, en dernier : un groupe qui contient un fait typé (attaque, accord, rupture…) n'est jamais touché.
    const V = items.map(ficheVisite), visites = V.filter(Boolean);
    for (let b = 1; b < visites.length; b++) for (let c = 0; c < b; c++) {
      const x = tete(groupe[visites[c].i]), y = tete(groupe[visites[b].i]); if (x === y || !memeVisite(visites[c], visites[b])) continue;
      const u = reunis(x), v = reunis(y); if (u.concat(v).some(i => items[i].y) || u.some(i => V[i] && v.some(j => V[j] && autreVisite(V[i], V[j])))) continue;
      chef[Math.max(x, y)] = Math.min(x, y);
    }
    groupe.forEach((k, i) => { const t = tete(k); if (t !== k) { groupe[i] = t; membres[t].push(i); } });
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
  /* Un même territoire dont une quinzaine de médias rapportent des violences le même jour traverse une crise majeure : ses faits montent d'un cran,
     et ceux que quatre médias rapportent deviennent critiques, sauf s'il s'agit d'une réaction ou d'une retombée (condamnation, vols annulés, pétrole). Le compte se fait par conflit suivi, ou par pays quand aucun conflit n'est reconnu. */
  const REACTION = mots("condemn\\w*|condamn\\w*|denonc\\w*|denounc\\w*|deplor\\w*|calls? (?:for|on)|appel\\w* a|urges?|vows?|jure(?:nt)?|promet\\w*|warns?|justif\\w*|questions?|what (?:we|to) know|ce que (?:l'on|nous) sa\\w*|(?:a |un )?(?:look at|regard sur)|first (?:statement|remarks|comments)|declaration|s'entretien\\w*|(?:speaks|spoke|talks?) (?:with|to)|solidari\\w*"
    + "|(?:exprim\\w*|apport\\w*|affich\\w*|reaffirm\\w*|assur\\w*) (?:\\S+ ){0,3}?soutien|express\\w* (?:\\S+ ){0,3}?(?:support|concerns?|condolences)|concerned|qualifie\\w*|(?:re)?acts to|reacts?|reactions?|reag\\w*|protest(?:s|ed|e|ent|ations?)?|manifest(?:ent|ations?)|lawmakers|congress|congres|democrat(?:e|es|s)?|surmont\\w*|surmount\\w*|overcom\\w*|barbar\\w*|slams?|slammed|fustig\\w*|rejects?|rejett\\w*|defend(?:s|ent|ed|re)?|salue\\w*|hails?|felicit\\w*|regret\\w*|inquiet\\w*|preoccup\\w*|inaccept\\w*|unaccept\\w*|violat\\w* (?:\\S+ ){0,2}?(?:law|charter|sovereignty)|viol\\w* (?:\\S+ ){0,2}?(?:droit|charte|souverainete)|invit\\w*|reclam\\w*|demands?|exig\\w*|(?<!infrastructures? )critiqu\\w*|critici\\w*|funerailles|funerals? (?:of|for|held)|visits?|visite\\w*|energy aid|aide energetique|dialogue"
    + "|(?:oil|gas|crude|stock|energy) (?:prices?|markets?|stocks?|rises?|rose|surges?|surged|jumps?|jumped|falls?|fell|drops?|soars?|climbs?)|prix (?:du|des) (?:petrole|baril|gaz|brut|carburants?)|petrole (?:augmente|grimpe|bondit|s'envole|flambe|recule|baisse)|(?:cours|baril) (?:du|de) (?:petrole|brut)|bourses?|airlines?|compagnies aeriennes|(?:flights?|vols) (?:\\S+ ){0,3}?(?:cancel\\w*|suspend\\w*|halted|annule\\w*|resum\\w*|divert\\w*|detourne\\w*)|(?:cancel\\w*|suspend\\w*|annul\\w*|halts?) (?:\\S+ ){0,4}?(?:flights?|vols)|(?:swap\\w*|exchang\\w*|echang\\w*) (?:\\S+ ){0,4}?(?:prisoners|prisonniers)");
  /* L'ordre des mots tranche. « 18 tués à Gaza, le Hamas appelle à… » ou « Israël frappe le Liban, le Hezbollah jure de… » rapportent d'abord un fait ; « Le Kremlin condamne la frappe qui a tué 12 personnes » commence par la réaction.
     Les deux-points deviennent « zz », car « Iran strikes: China urges… » parle de frappes contre l'Iran, et non de frappes contre la Chine. */
  const COMBIEN = "(?:\\d+|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente|quarante|cinquante|cent|dizaines?|douzaines?|vingtaine|trentaine|centaines?|plusieurs|two|three|four|five|seven|eight|nine|ten|eleven|twelve|dozens?|scores|hundreds|several)(?! (?:jours?|mois|ans?|semaines?|heures?|days?|weeks?|months?|years?|hours?) )";
  const FAIT_DIT = mots(COMBIEN + " (?:\\S+ ){0,4}?(?:tue(?:e|es|s)?|morts?|blesse(?:e|es|s)?|killed|dead|wounded|injured)|(?:tue|tuent|tuant|tues?|kills?|killed|killing) (?:\\S+ ){0,3}?" + COMBIEN
    + "|(?:israel|iran|us|usa|russia|ukraine|turkey|pakistan|india|saudi arabia|idf|army|forces|military|troops|drones?|missiles?|jets|rockets?|hezbollah|houthis|rsf) (?:(?:strikes?|attacks?|bombs?|hits?|bombards?|pounds?|targets?)(?= (?!zz|on |in |against |near |by |that |which |continue|kill|from |and |are |were |was |is |as |over |across |viol|will |of |at |to |after |amid |have |has |had ))|struck|bombed|attacked|killed|launched|launches|fired)"
    + "|(?<!(?:la|une|cette|sa|derniere|nouvelle|apres|contre) )(?:frappe|attaque|bombarde|pilonne|vise|cible)(?= (?:l'|(?:le|la|les|un|une|des|plusieurs|\\d+) ))|(?:bombarde|pilonne)|(?:frappent|bombardent|pilonnent|attaquent|visent|ciblent)|(?:a|ont) (?:\\S+ )?(?:frappe|bombarde|pilonne|attaque|vise|largue)|(?:a|ont) lance (?:\\S+ ){0,3}?(?:attaques?|frappes?|missiles?|drones?|raids?|offensive)");
  const place = (T, re) => { re.lastIndex = 0; const m = re.exec(T); return m ? m.index : -1; }, SUITE_DE = /^ (?:after|following|amid|apres|suite a|au lendemain) /;
  const commente = x => { if (!x) return false; const T = norm(String(x).replace(/\s*[:;]\s/g, ' zz ')), r = place(T, REACTION); if (r < 0) return false; const f = SUITE_DE.test(T) ? -1 : place(T, FAIT_DIT); return !(f >= 0 && f < r); };
  const COMMENTE = it => commente(it.t) || commente(it.f);
  const CRISE = 15, FAITS_VIOLENTS = ['attaque', 'operation', 'prise', 'nucleaire', 'coup'], foyersDe = it => it.c.length ? it.c : it.p.slice(0, 1);
  function crises(items, S) {
    const par = {}, autre = s => (S[s] || {}).etranger; items.forEach(it => { if (it.g >= 3 && FAITS_VIOLENTS.includes(it.y)) foyersDe(it).forEach(k => (par[k] = par[k] || []).push([Date.parse(it.d), it.s])); });
    const brule = it => { const t = Date.parse(it.d); return foyersDe(it).some(k => { if (!par[k]) return false; const s = [...new Set(par[k].filter(([d]) => Math.abs(d - t) <= 12 * HEURE).map(([, s]) => s))]; return s.filter(x => !autre(x)).length >= CRISE || s.length >= CRISE + 10; }); };
    return { brule, crise: it => it.g >= 3 && !COMMENTE(it) && brule(it) };
  }
  function niveau(it, cote, crise) {
    if (!it.g) return 0;
    const pres = proximite(it.p, it.c), prox = pres > 2 ? pres : pres || it.g >= 4 || it.n >= 4 ? 2 : 1;
    let pts = it.g + prox + (it.n >= 4 ? 2 : it.n >= 2 ? 1 : 0) + (crise ? 1 : 0);
    if (cote === 'D' || cote === 'E') pts -= it.n >= 2 ? 1 : 2;
    const reagit = pres < 3 && FAITS_VIOLENTS.includes(it.y) && COMMENTE(it);   // « le Kremlin condamne la frappe » reste à suivre ; s'il cite un bilan lourd, la réaction s'arrête au niveau élevé
    if (pts >= 9 && it.g >= 4 && it.y !== 'humanitaire' && !reagit || crise && it.n >= 4 && FAITS_VIOLENTS.includes(it.y)) return 3;
    if (pts >= 7 && !(it.g < 4 && reagit)) return 2;
    return pts >= 5 ? 1 : 0;
  }

  /* ---------- OUTILS DE DATE ET D'IDENTIFIANT ---------- */
  function hacher(s) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); return (h1 >>> 0).toString(36).padStart(7, '0').slice(-7); }
  function cle(lien) { return hacher(String(lien || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/#.*$/, '').replace(/[?&](?:utm_[^&]*|at_[^&]*|xtor=[^&]*|traffic_source=[^&]*|CMP=[^&]*)/gi, '').replace(/[?/]+$/, '').toLowerCase()); }
  /* Un média ne peut parler que pour son propre site : un lien qui mène ailleurs reçoit un numéro à part, si bien qu'un flux piraté ne peut pas faire passer la dépêche d'un autre pour déjà lue.
     Le navigateur et l'agent partagent ce fichier : pas d'objet URL ici, l'agent n'en dispose pas. */
  const MEME_MEDIA = { __proto__: null, 'bbci.co.uk': 'bbc.com', 'bbc.co.uk': 'bbc.com', 'sputnikglobe.com': 'ria.ru', 'rtenfrancais.tv': 'rt.com', 'mediaguinee.com': 'mediaguinee.org', 'war.gov': 'defense.gov' };
  function domaine(u) {
    const m = /^https?:\/\/(?:[^/?#@]*@)?([^/:?#]+)/i.exec(u || ''); if (!m) return '';
    const p = m[1].toLowerCase().split('.'), n = p.length > 2 && p[p.length - 1].length === 2 && /^(?:com?|org|net|gov|gouv|gob|ac|edu)$/.test(p[p.length - 2]) ? 3 : 2, d = p.slice(-n).join('.');
    return MEME_MEDIA[d] || d;
  }
  const numero = (lien, src) => cle(domaine(lien) === domaine(src.url) ? lien : src.id + '|' + lien);
  const LIEN_MAX = 1000;   // le plus long lien réel compte 257 caractères (27/12/2026)
  const jourDe = ms => new Date(ms).toISOString().slice(0, 10);
  const MOIS = { __proto__: null, january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11, janvier: 0, fevrier: 1, mars: 2, avril: 3, mai: 4, juin: 5, juillet: 6, aout: 7, septembre: 8, octobre: 9, novembre: 10, decembre: 11 };
  /* Renvoie une date en millisecondes, ou null : une date illisible n'est JAMAIS remplacée par « maintenant ». */
  const MOIS_AR = {"يناير": 0, "فبراير": 1, "مارس": 2, "أبريل": 3, "مايو": 4, "يونيو": 5, "يوليو": 6, "أغسطس": 7, "سبتمبر": 8, "أكتوبر": 9, "نوفمبر": 10, "ديسمبر": 11};
  function lireDate(v) {
    const s = String(v == null ? '' : v).trim(); if (!s) return null;
    const ar = s.match(/^(\d{1,2}) ([\u0621-\u064a]+) (\d{4})$/); if (ar) return Object.hasOwn(MOIS_AR, ar[2]) ? Date.UTC(+ar[3], MOIS_AR[ar[2]], +ar[1], 12) : null;   // Al-Masdar : 02 يناير 2027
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
  const alphabet = s => s.replace(/[\u{1D400}-\u{1D7FF}]/gu, c => c.normalize('NFKC')).replace(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, '').replace(/[\uD800-\uDFFF]/gu, '').normalize('NFC');   // sont aussi retirés les demi-caractères et les marques qui inversent le sens d'écriture
  /* « L'article X est apparu en premier sur Y » : formule ajoutée par le logiciel du site, qui n'apprend rien. */
  const sansFormule = s => { const r = s.replace(/(?:L[’']article|Cet article|The post|The article)\s(?:(?!L[’']article|The post).){0,300}?\s?(?:est apparu en premier sur|appeared first on|first appeared on)\s.{0,60}$/i, '').trim(); return r === s.trim() || !r || /[.!?…»)]$/.test(r) ? r : r + '…'; };
  /* Maliactu ouvre chaque résumé par sa propre présentation (« Informations sur le Mali… ») : le classement ne lit qu'à partir du titre. */
  const sansEnTete = (resume, titre) => { const k = titre.length < 12 ? -1 : resume.toLowerCase().indexOf(titre.toLowerCase()); return k > 0 ? resume.slice(k) : resume; };
  const BALISE = /<(?:[^<>]*|[^>]{0,500})>/g;   // écrit ainsi, un texte fait de milliers de « < » ne bloque pas la lecture
  const propre = (s, max) => { const t = alphabet(String(s == null ? '' : s)).replace(BALISE, ' ').replace(/\s+/g, ' ').trim(); if (t.length <= max) return t; const c = t.slice(0, max); return c.slice(0, Math.max(max - 25, c.lastIndexOf(' '))).replace(/[\uD800-\uDBFF]$/, '').trim() + '…'; };

  /* ---------- QUI REPRÉSENTE UN FAIT ----------
     Range les dépêches d'un même fait, la plus sûre d'abord : niveau, cote de la source, français, puis la plus récente.
     Quand le bilan a changé en cours de route, le titre qui donne le bilan précis le plus élevé passe devant, à condition d'être appuyé :
     une source cotée A ou B, ou deux sources dont les bilans sont proches. Un seul média, piraté ou trompé, ne peut donc pas imposer son chiffre. */
  function ordonner(l, S) {
    const cote = x => (S[x.s] || {}).cote, ms = x => x.ms || Date.parse(x.d), v = x => (x.l || 0) * 100 + 'EDCBA'.indexOf(cote(x)) * 10 + ((S[x.s] || {}).langue === 'fr' ? 6 : 0) - ((S[x.s] || {}).etranger ? 150 : 0);
    const tri = l.slice().sort((x, y) => v(y) - v(x) || ms(y) - ms(x)), haut = Math.max(...l.map(x => x.l || 0)); if (!haut) return tri;
    const bilans = l.filter(x => (x.l || 0) === haut).map(x => ({ x, T: norm(x.f || x.t) })).map(q => ({ ...q, m: morts(q.T) })).filter(q => q.m); if (new Set(bilans.map(q => q.m)).size < 2) return tri;
    const precis = bilans.filter(q => !/ (?:dizaines?|centaines?|dozens|scores|hundreds|en direct|live) /.test(q.T));   // « onze enfants tués » ne chasse pas « 28 morts »
    const appuye = q => /^[AB]$/.test(cote(q.x) || '') || new Set(precis.filter(p => Math.abs(p.m - q.m) <= .25 * Math.max(p.m, q.m)).map(p => p.x.s)).size > 1;
    const surs = precis.filter(appuye); if (!surs.length) return tri;
    const fort = Math.max(...surs.map(q => q.m)), k = tri.findIndex(x => bilans.some(q => q.x === x && (q.m === fort || q.m < fort && q.m >= .8 * fort && !(S[x.s] || {}).etranger))); tri.unshift(...tri.splice(k, 1));
    return tri;
  }

  /* ---------- MISE EN ORDRE ----------
     Regroupe les reprises, calcule les niveaux d'alerte et compte les alertes de chaque jour.
     L'agent la rappelle après la traduction, pour rapprocher une dépêche anglaise d'une dépêche française. */
  function ranger(qui, formes) {
    const T = grouper(formes); if (!qui.some(q => q.x)) return T;
    const nous = formes.map((_, i) => i).filter(i => !qui[i].x), B = grouper(nous.map(i => formes[i])), base = new Map(nous.map((i, q) => [i, 'b' + B[q].k])), ensemble = new Map();
    T.forEach((q, i) => { if (base.has(i)) { if (!ensemble.has(q.k)) ensemble.set(q.k, []); ensemble.get(q.k).push(i); } });
    const k = formes.map((f, i) => {
      if (base.has(i)) return base.get(i); const eux = ensemble.get(T[i].k); if (!eux) return 't' + T[i].k;
      const m = empreinte(f.titre), note = j => empreinte(formes[j].titre).filter(v => m.includes(v)).length - Math.abs(formes[j].d - f.d) / (100 * HEURE);
      return base.get(eux.reduce((x, y) => (note(y) > note(x) ? y : x)));
    });
    const par = {}; k.forEach((g, i) => (par[g] = par[g] || new Set()).add(formes[i].s));
    return k.map(g => ({ k: g, n: par[g].size }));
  }
  const JUMEAUX = {"aj_ar": "aje", "rt_ar": "rt_fr", "ria_ru": "ria", "tass_ru": "tass", "dabanga_ar": "dabanga", "elpais_am": "elpais", "trt_tr": "trtworld", "ynet2_he": "ynet_he", "cna_pol": "cna_intl", "eltiempo_j": "eltiempo", "bbc_ar": "bbc", "bbc_fa": "bbc", "bbc_es": "bbc", "bbc_pt": "bbc", "bbc_ru": "bbc", "bbc_tr": "bbc", "bbc_zh": "bbc", "bbc_ur": "bbc", "bbc_ps": "bbc", "bbc_hi": "bbc", "bbc_bn": "bbc", "bbc_my": "bbc", "bbc_am": "bbc", "bbc_ti": "bbc", "bbc_so": "bbc", "bbc_sw": "bbc", "bbc_ha": "bbc"};   // la même maison dans deux langues ne compte que pour une source
  function finaliser(items, S, jours, maintenant) {
    items.forEach(it => { const q = juge(it, S[it.s]); if (q.g) { it.g = q.g; it.y = q.type; } else { delete it.g; delete it.y; } });
    const G = ranger(items.map(it => ({ x: !!(S[it.s] || {}).etranger })), items.map(it => ({ titre: it.f || it.t, r: it.r, d: Date.parse(it.d), s: JUMEAUX[it.s] || it.s, p: it.p, c: it.c, y: it.y })));
    items.forEach((it, i) => { it.k = G[i].k; it.n = G[i].n; delete it.l; });
    // Au-delà de 60 heures, un conflit lointain ne garde que les faits graves, repris, ou venus d'un centre de recherche.
    items = items.filter(it => maintenant - Date.parse(it.d) < 2.5 * JOUR || it.g || it.n > 1 || (S[it.s] || {}).cote === 'A' || it.c.includes('c_aes') || a(it.p, ...AES));
    // Un groupe porte un seul numéro stable : l'identifiant de sa première dépêche.
    const tete = {}; items.slice().sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : x.id < y.id ? -1 : 1)).forEach(it => { if (!(it.k in tete)) tete[it.k] = it.id; });
    const { crise, brule } = crises(items, S), suivis = new Set(items.filter(it => !(S[it.s] || {}).etranger).map(it => it.k));
    /* Une même déclaration arrive sous dix formes, et une seule non reconnue suffirait à la rendre critique : la majorité du groupe décide. */
    const avis = {}; items.forEach(it => { if (it.g >= 3 && FAITS_VIOLENTS.includes(it.y)) { const q = avis[it.k] = avis[it.k] || [0, 0]; q[0]++; if (COMMENTE(it)) q[1]++; } });
    const reaction = it => !!avis[it.k] && avis[it.k][1] * 2 > avis[it.k][0];
    items.forEach(it => {
      const dite = reaction(it), seul = !suivis.has(it.k) && it.n < 2 && it.g && (COMMENTE(it) || it.g < 4 && brule(it));
      it.k = tete[it.k]; const l = seul ? 0 : niveau(it, (S[it.s] || {}).cote, !dite && crise(it));
      if (l) it.l = l; else delete it.l;
      if (it.k === it.id) delete it.k; if (it.n < 2) delete it.n;
    });
    items.sort((x, y) => (x.d < y.d ? 1 : x.d > y.d ? -1 : x.id < y.id ? -1 : 1));

    // Alertes distinctes par jour (une seule par événement), recalculées sur la durée de l'archive.
    const parJour = {};
    items.forEach(it => { if (!it.l || (S[it.s] || {}).etranger) return; const j = it.d.slice(0, 10), k = it.k || it.id; (parJour[j] = parJour[j] || {})[k] = Math.max((parJour[j] || {})[k] || 0, it.l); });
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
  // Chaque changement est daté au premier passage qui l'applique. Les alertes sont recomptées sur toute l'archive : leur série change donc dès son premier jour entier.
  // Le premier passage compte aussi les articles des sept derniers jours : c'est donc là que les séries changent, et non le jour du passage.
  const PREMIER_JOUR = ms => jourDe(ms - DUREE_ARCHIVE + JOUR);
  const RUPTURES = [{ t: 'Nouvelles règles d’alerte', d: PREMIER_JOUR }, { t: 'Sites officiels ajoutés', d: PREMIER_JOUR }, { t: 'Regroupement des reprises revu', d: PREMIER_JOUR }, { t: 'Sept conflits ajoutés', d: jourDe }, { t: 'Alertes notées partout de la même façon', d: PREMIER_JOUR }, { t: 'Lieux mieux reconnus', d: PREMIER_JOUR }, { t: 'El País compté à part, avec les médias en d’autres langues', d: jourDe }];
  function ruptures(avant, maintenant) {
    const l = (avant || []).slice(); RUPTURES.forEach(r => { if (!l.some(x => x.t === r.t)) l.push({ d: r.d(maintenant), t: r.t }); });
    return l.sort((x, y) => (x.d < y.d ? -1 : 1));
  }
  function passage(etat, bruts, sante, sources, maintenant) {
    const S = {}; sources.forEach(s => S[s.id] = s);
    const jours = JSON.parse(JSON.stringify((etat.stats && etat.stats.jours) || {}));
    const suivi = JSON.parse(JSON.stringify((etat.stats && etat.stats.sources) || {}));
    const vus = Object.assign({}, etat.vus || {}), foyersAvant = (etat.veille && etat.veille.foyers) || []; suivre(foyersAvant);
    const archive = new Map(((etat.veille && etat.veille.items) || []).filter(it => S[it.s]).map(it => [it.id, Object.assign({}, it)]));
    let nouveaux = 0, sansDate = 0, anciens = 0; const dejaSuivis = new Set(Object.values(jours).flatMap(J => Object.keys(J.c || {})));

    for (const b of bruts) {
      const src = S[b.sourceId]; if (!src || !b.title || !/^https?:\/\//i.test(b.link || '') || b.link.length > LIEN_MAX) continue;
      const id = numero(b.link, src); let d = lireDate(b.pubDate), inconnue = false; if (!Number.isFinite(d)) d = null;
      if (vus[id]) { if (d === null || d > maintenant + JOUR) vus[id] = jourDe(maintenant); continue; }   // un article sans date, ou daté de l'avenir, reste « déjà vu » tant que le flux le montre
      if (src.etranger && (d === null || d > maintenant + JOUR)) { sansDate++; continue; }
      if (d === null || d > maintenant + JOUR) { d = maintenant; inconnue = true; sansDate++; }
      else if (d > maintenant) d = maintenant;                              // décalage horaire mal déclaré
      if (maintenant - d > DUREE_ARCHIVE) { anciens++; continue; }
      const jour = jourDe(d); vus[id] = jour; nouveaux++;
      const titre = propre(b.title, 260), texte = sansEnTete(propre(b.description, 1500), titre);
      const fr = src.etranger ? redresser(propre(b.fr, 400), titre, src) : ''; if (src.etranger && !fr) { delete vus[id]; nouveaux--; continue; }   // pas encore traduit : il reviendra au prochain passage
      const x = analyser(fr || titre, fr ? '' : texte, src);

      const J = jours[jour] || (jours[jour] = { t: 0, bf: 0, aes: 0, c: {}, z: {}, h: {}, b: {}, ba: {}, zt: {}, p: {}, s: {} });
      J.s = J.s || {}; J.s[src.id] = (J.s[src.id] || 0) + 1;
      if (x.hors) { J.x = (J.x || 0) + 1; continue; }                       // sport et divertissement : hors statistiques
      if (src.etranger) { if (x.g) archive.set(id, Object.assign({ id, t: titre, f: fr, u: b.link, d: new Date(d).toISOString().slice(0, 16) + 'Z', s: src.id, p: x.pays, z: x.zone, h: x.theme, c: x.conflits, g: x.g, y: x.type }, inconnue ? { i: 1 } : {})); continue; }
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
    // Un conflit qui entre dans la liste reçoit aussitôt les dépêches de la semaine qui le concernent, et elles sont comptées à leur jour.
    const integrer = (l, connus) => { const neufs = CONFLITS.filter(c => !connus.has(c.id)).map(c => c.id); if (neufs.length) l.forEach(it => { if (!S[it.s]) return; const e = S[it.s].etranger && it.f, x = analyser(e || it.t, e ? '' : it.r || '', S[it.s]); if (x.hors) return; neufs.forEach(c => { if (!x.conflits.includes(c) || it.c.includes(c)) return; it.c = CONFLITS.map(q => q.id).filter(q => q === c || it.c.includes(q)); const J = jours[it.d.slice(0, 10)]; if (J && !S[it.s].etranger) J.c[c] = (J.c[c] || 0) + 1; }); }); };
    // Une dépêche étrangère gardée suit les règles du jour : sans cela, un titre retraduit ou un lieu corrigé attendrait sa sortie de l'archive. Ces médias ne comptent pas dans les courbes.
    archive.forEach(it => { if (!S[it.s].etranger || !it.f) return; const x = analyser(it.f, '', S[it.s]); if (!x.hors && (x.pays.join() !== it.p.join() || x.conflits.join() !== it.c.join())) Object.assign(it, { p: x.pays, z: x.zone, h: x.theme, c: x.conflits }); });
    integrer([...archive.values()], dejaSuivis);
    let items = [...archive.values()].filter(it => {
      const double = it.s + ((S[it.s] || {}).etranger ? it.t : norm(it.t)); if (deja.has(double)) return false; deja.add(double);   // même titre, même source, autre lien
      const age = maintenant - Date.parse(it.d);
      const coeur = it.c.length || a(it.p, ...AES) || it.g;
      const voisin = a(it.p, ...VOISINS);
      if (age > 3 * JOUR && it.r && !it.y && !it.c.includes('c_aes') && !a(it.p, ...AES)) delete it.r;   // passé trois jours, seul le résumé d'un fait typé sert encore (memesFaits)
      return age <= (coeur ? DUREE_ARCHIVE : voisin ? 2 * JOUR : 1 * JOUR);
    });
    items = finaliser(items, S, jours, maintenant);
    const liste = foyers(items, foyersAvant, maintenant, S), entres = liste.filter(f => !CONFLIT[f.id]).map(f => f.id);
    if (entres.length) { const connus = new Set(CONFLITS.map(c => c.id)); suivre(liste); integrer(items, connus); items = finaliser(items, S, jours, maintenant); }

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
      veille: { genere: iso, sources: { total: sources.length, repond }, foyers: liste, mouvement: mouvement(items, maintenant), items },
      stats: { genere: iso, ruptures: ruptures(etat.stats && etat.stats.ruptures, maintenant), jours: Object.fromEntries(Object.entries(jours).sort((x, y) => (x[0] < y[0] ? -1 : 1))), sources: suivi },
      vus,
      bilan: { nouveaux, sansDate, anciens, archives: items.length, entres }
    };
  }

  /* Extrait qui ouvre le site sans attendre la liste entière : toutes les alertes de la semaine,
     l'AES des deux derniers jours et les faits les plus repris. Mêmes dépêches, mêmes groupes : l'accueil ne change pas. */
  function accueil(veille) {
    const fin = Date.parse(veille.genere), G = {}, estAES = it => a(it.p, ...AES) || it.c.includes('c_aes'); veille.items.forEach(it => { const k = it.k || it.id; (G[k] = G[k] || []).push(it); });
    const L = Object.values(G).map(l => ({ l, ms: Math.max(...l.map(it => Date.parse(it.d))), n: new Set(l.map(it => it.s)).size })), age = g => (fin - g.ms) / HEURE;
    const forts = L.filter(g => g.l.some(it => it.l > 1) || age(g) <= 50 && g.l.some(it => it.l || estAES(it))), pris = new Set(forts);
    const repris = L.filter(g => !pris.has(g) && age(g) <= 48 && g.n >= 3).sort((x, y) => (age(y) <= 24) - (age(x) <= 24) || y.n - x.n || y.ms - x.ms).slice(0, 30), ids = new Set();
    forts.concat(repris).forEach(g => g.l.forEach(it => ids.add(it.id)));
    return { genere: veille.genere, sources: veille.sources, foyers: veille.foyers, mouvement: veille.mouvement, items: veille.items.filter(it => ids.has(it.id)).map(it => { if (!it.r || estAES(it)) return it; const c = Object.assign({}, it); delete c.r; return c; }) };
  }

  /* ---------- SILENCE DES SOURCES ----------
     Une semaine sans attaque relevée au Burkina Faso peut tenir aux médias plutôt qu'au terrain : en un mois et 40 000 articles,
     un seul titre a rapporté des attaques dans le pays. On le dit donc au lecteur au lieu de laisser croire au calme. */
  const ENDURE = mots("enlev\\w*|kidnap\\w*|abduct\\w*|incursions?|offensives? (?:terroristes?|jihadistes?|djihadistes?)|repouss\\w*|repels?|repelled|repuls\\w*"), LIBERE = mots("liber\\w*|freed|released|rescued");
  function silence(items, fin) {
    const l = items.filter(it => it.p.includes('BF') && fin - Date.parse(it.d) < 7 * JOUR);
    // Un communiqué d'opération ou une libération d'otages ne montre pas que les attaques sont rapportées : seule une attaque, un enlèvement ou une incursion lève l'avertissement.
    if (l.length < 30 || l.some(it => { const T = norm(it.t); return it.l && (it.y === 'attaque' || it.y === 'prise' || present(T, ENDURE) && !present(T, LIBERE)); })) return '';
    return `Aucune attaque au Burkina Faso n’apparaît, sur sept jours, dans les ${l.length} dépêches rattachées au pays. Ce relevé se limite aux sources suivies : il ne suffit donc pas, à lui seul, pour juger de la situation sur le terrain.`;
  }

  /* ---------- LECTURE STATISTIQUE ---------- */
  const somme = (jours, liste, f) => liste.reduce((s, j) => s + (jours[j] ? f(jours[j]) || 0 : 0), 0);
  function periode(jours, fin, n) { const out = []; const base = Date.parse(fin + 'T00:00Z'); for (let i = n - 1; i >= 0; i--) out.push(jourDe(base - i * JOUR)); return out; }

  racine.GW = {
    JOUR, HEURE, norm, mots, compte, present, PAYS, LISTE_PAYS, ZONES, ZONE, THEMES, THEME, COLONNES, MATRICE, pertinence,
    DESKS, deskDeZone, BLOCS, CONFLITS, CONFLIT, REGIONS, suivre, foyers, mouvement, AES, VOISINS, TYPES, TYPE, analyser, gravite, morts, effectifs, empreinte, grouper, memesFaits, proximite, niveau, crises, redresser, ordonner,
    cle, numero, jourDe, lireDate, propre, sansTitre, passage, reordonner, accueil, silence, somme, periode,
    NIVEAUX: { 3: 'Critique', 2: 'Élevée', 1: 'À suivre' }
  };
})(typeof window !== 'undefined' ? window : globalThis);
