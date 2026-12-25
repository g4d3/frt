# Review checklist – content not taken from your source documents

Tick each item once you have checked it against a source you trust. Generated 23 Nov 2026.

<!-- REVIEW-STATUS-START -->
**Status reconciled 24 Dec 2026: NOT COMPLETE.** 141 unticked checklist items, 15 partial and 0 completed. These are checklist items, not a count of unique clinical concepts.

| Area | Current evidence | Governance status |
| --- | --- | --- |
| HCID table | 308 rows; checked 2026-11-23 | Re-review pending against UKHSA's 24 Dec 2026 update |
| Nipah geography | UKHSA highlights Telangana; existing areas cover West Bengal and Kerala | Clinical and geography review pending; no polygon invented |
| Expert-sourced content | 40 pathogen rows, 21 exposure rules and 1 HCID row | Row-level review required; sections 1, 2 and 5 |
| Country tags and map outlines | Manual items in sections 3 and 4 | Not signed off |
| Local outbreak list | Local Ebola detail says `>11,000`; ECDC's 23 Dec page reports 13,759 confirmed cases using data to 21 Dec | Source re-check and named clinical review pending; review by 29 Dec does not establish currency |
| Website and metadata | Reconciled 24 Dec 2026 | Administrative update only, not clinical approval |

<!-- REVIEW-STATUS-END -->

## 1. Rules marked "Expert" (exposure_map.csv)

Generated from every CSV row whose source contains `Expert`. Status values are preserved when this script is rerun.

- [ ] kfd · tick → kfd; source: Expert
- [/] GLOBAL · tick → sfts; source: Expert
- [/] KEN;ARE;CHL · mite → scrub – Sporadic reports only outside the Asia-Pacific ‘tsutsugamushi triangle’.; source: Expert
- [/] GLOBAL · dog → pasteurella; source: Expert
- [/] GLOBAL · cat → pasteurella; source: Expert
- [/] strep_suis · pig → strep_suis; source: Expert
- [/] GLOBAL · pig → hev; source: Expert
- [/] GLOBAL · raw_meat → hev – Pork, game, liver sausage (incl. Europe).; source: Expert
- [/] strep_suis · raw_meat → strep_suis – Raw pork / blood dishes.; source: Expert
- [/] GLOBAL · cruise_spa → legionella; source: Expert
- [/] GLOBAL · cruise_spa → resp_viruses; source: Expert
- [ ] lyme · tick → anaplasma; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] middle-east;arabian-peninsula;central-asia;south-asia;north-africa;MNG;CHN;BRA · horse → glanders; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] USA;CAN;caribbean;central-america;south-america · mosquito → alpha_enceph; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] AUS;PNG · mosquito → mve; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] AUS;PNG;pacific-islands · mosquito → rrv; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] FIN;SWE;RUS;ZAF · mosquito → sindbis; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] GLOBAL · livestock → orf; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] northern-europe;western-europe;southern-europe;eastern-europe · cat → orthopox – Cowpox; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] northern-europe;western-europe;southern-europe;eastern-europe · rodent → orthopox – Cowpox; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] IND;PAK;BGD;NPL;BRA · livestock → orthopox – Buffalopox / vaccinia-like; source: RIPL manual v31 Table 7 (test available); Expert (geography)

## 2. Pathogens with "Expert" sources (pathogens.csv)

Review the fields identified by each source. `Expert (geography)` does not necessarily mean the incubation period is Expert-derived.

- [/] kfd · Kyasanur Forest disease – incubation 3–8 d; source: Expert
- [/] sfts · Severe fever with thrombocytopenia syndrome (SFTS) – incubation 7–14 d (typically ~9 d); source: UKHSA SFTS page; Expert
- [/] legionella · Legionnaires' disease – incubation 2–10 d (up to 14); source: Expert
- [/] pasteurella · Wound infection (Pasteurella, Capnocytophaga) – incubation 1–7 d; source: Expert
- [/] strep_suis · Streptococcus suis – incubation hours–7 d; source: Expert
- [ ] anaplasma · Human granulocytic anaplasmosis (Anaplasma phagocytophilum) – incubation 5–21 d; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] glanders · Glanders (Burkholderia mallei) – incubation 1–14 d; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] alpha_enceph · Equine encephalitis viruses (EEE, WEE, VEE) – incubation 2–14 d (VEE 1–6 d); source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] mve · Murray Valley encephalitis – incubation 5–28 d; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] rrv · Ross River / Barmah Forest virus – incubation 3–21 d; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] sindbis · Sindbis virus (Ockelbo / Pogosta disease) – incubation about 1 week; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] orf · Orf / parapoxviruses (milker's nodule) – incubation 3–7 d; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] orthopox · Cowpox & other orthopoxviruses (buffalopox, vaccinia-like) – incubation 7–14 d; source: RIPL manual v31 Table 7 (test available); Expert (geography)
- [ ] bunyamwera · Bunyamwera virus – incubation about 1–2 weeks; source: User arbovirus table (Nov 2026); incubation Expert
- [ ] calif_enceph · California serogroup (La Crosse, Jamestown Canyon, California encephalitis) – incubation 5–15 d (La Crosse); source: User arbovirus table (Nov 2026); User VHF table (Nov 2026); incubation Expert
- [ ] heartland · Heartland / Bourbon virus – incubation about 2 weeks; source: User arbovirus table (Nov 2026); incubation Expert
- [ ] slev · St Louis encephalitis – incubation 4–14 d; source: User arbovirus table (Nov 2026); User VHF table (Nov 2026); incubation Expert
- [ ] spondweni · Spondweni virus – incubation 3–14 d (as Zika); source: User arbovirus table (Nov 2026); incubation Expert
- [ ] onnv · O'nyong-nyong virus – incubation about 8 d; source: User arbovirus table (Nov 2026); incubation Expert
- [ ] banna · Banna virus – incubation not well defined; source: User arbovirus table (Nov 2026); incubation Expert
- [ ] ctf · Colorado tick fever – incubation 3–6 d (up to 14); source: User arbovirus table (Nov 2026); incubation Expert
- [ ] omsk · Omsk haemorrhagic fever – incubation 3–8 d; source: User VHF table (Nov 2026); incubation Expert
- [ ] guanarito · Venezuelan haemorrhagic fever (Guanarito virus) – incubation 7–14 d; source: User VHF table (Nov 2026); incubation Expert
- [ ] sabia · Brazilian haemorrhagic fever (Sabiá virus) – incubation 7–14 d; source: User VHF table (Nov 2026); incubation Expert
- [ ] cl · Cutaneous leishmaniasis – incubation weeks–months; source: User parasite table (Nov 2026); incubation Expert
- [ ] mcl · Mucocutaneous leishmaniasis (espundia) – incubation months–years after skin lesion; source: User parasite table (Nov 2026); incubation Expert
- [ ] giardia · Giardiasis – incubation 7–14 d (1–3 weeks); source: User parasite table (Nov 2026); incubation Expert
- [ ] crypto · Cryptosporidiosis – incubation 2–10 d; source: User parasite table (Nov 2026); incubation Expert
- [ ] cyclospora · Cyclosporiasis – incubation about 7 d; source: User parasite table (Nov 2026); incubation Expert
- [ ] cystoiso · Cystoisosporiasis (Cystoisospora belli) – incubation about 1 week; source: User parasite table (Nov 2026); incubation Expert
- [ ] trichuris · Whipworm (Trichuris trichiura) – incubation 2–3 months to eggs; source: User parasite table (Nov 2026); incubation Expert
- [ ] enterobius · Pinworm / threadworm (Enterobius) – incubation 2–6 weeks; source: User parasite table (Nov 2026); incubation Expert
- [ ] lf · Lymphatic filariasis (Wuchereria / Brugia) – incubation months (acute lymphangitis can be earlier); source: User parasite table (Nov 2026); incubation Expert
- [ ] mansonella · Mansonellosis (Mansonella perstans) – incubation months; source: User parasite table (Nov 2026); incubation Expert
- [ ] oncho · Onchocerciasis (river blindness) – incubation 9–24 months; source: User parasite table (Nov 2026); incubation Expert
- [ ] loa · Loiasis (Loa loa) – incubation months (travellers: acute swellings, eosinophilia); source: User parasite table (Nov 2026); incubation Expert
- [ ] dracunculus · Guinea worm (Dracunculus) – incubation 10–14 months; source: User parasite table (Nov 2026); incubation Expert
- [ ] taeniasis · Taeniasis (beef/pork tapeworm) – incubation 8–12 weeks; source: User parasite table (Nov 2026); incubation Expert
- [ ] cysticercosis · Cysticercosis (T. solium) – incubation months–years; source: User parasite table (Nov 2026); incubation Expert
- [ ] babesia · Babesiosis – incubation 1–9 weeks; source: User parasite table (Nov 2026); incubation Expert

## 3. Country tags I drafted (countries.csv, tags / area_tags)

Check which countries carry each tag:

- [ ] **aedes** (135): ABW AFG AGO AIA ARG ASM ATG AUS BDI BEN BFA BGD BHS BLZ BOL BRA BRB BRN BTN CAF CHN CIV CMR COD COG COL COM CPV CRI CUB CUW CYM DJI DMA DOM ECU EGY ERI ETH FJI FSM GAB GHA GIN GLP GMB GNB GNQ GRD GTM GUF GUM GUY HKG HND HTI IDN IND JAM KEN KHM KIR KNA LAO LBR LCA LKA MAC MDG MDV MEX MHL MLI MMR MOZ MRT MSR MTQ MUS MWI MYS MYT NCL NER NGA NIC NPL NRU OMN PAK PAN PER PHL PLW PNG PRI PRY PYF REU RWA SAU SDN SEN SGP SLB SLE SLV SOM SSD STP SUR SXM SYC TCA TCD TGO THA TLS TON TTO TUV TWN TZA UGA USA VCT VEN VGB VIR VNM VUT WSM YEM ZMB ZWE
- [ ] **angiostrongylus** (24): ASM AUS BRA CHN CUB DOM FJI GUM HTI JAM JPN KHM LAO NCL PNG PRI PYF THA TON TWN USA VNM VUT WSM
- [ ] **atbf** (14): BWA ETH KEN LSO MOZ MWI NAM RWA SWZ TZA UGA ZAF ZMB ZWE
- [ ] **bartonella_bacill** (3): COL ECU PER
- [ ] **chagas** (21): ARG BLZ BOL BRA CHL COL CRI ECU GTM GUF GUY HND MEX NIC PAN PER PRY SLV SUR URY VEN
- [ ] **cocci** (10): ARG BOL BRA COL GTM HND MEX PRY USA VEN
- [ ] **enteric_high** (5): AFG BGD IND NPL PAK
- [ ] **gnathostoma** (16): BGD CHN ECU GTM IDN IND JPN KHM LAO MEX MMR MYS PER PHL THA VNM
- [ ] **hantavirus** (35): ALB ARG AUT BEL BGR BIH BLR BOL BRA CAN CHL CHN CZE DEU FIN FRA GRC HRV HUN KOR MNE NLD NOR PAN POL PRY ROU RUS SRB SVK SVN SWE UKR URY USA
- [ ] **hat_gambiense** (12): AGO CAF CIV CMR COD COG GAB GIN GNQ SSD TCD UGA
- [ ] **hat_rhodesiense** (6): KEN MWI TZA UGA ZMB ZWE
- [ ] **histo** (41): ARG BLZ BOL BRA CAN CHN CMR COD COL CRI CUB DOM ECU GHA GTM GUF GUY HND HTI IDN IND JAM KEN MEX MYS NGA NIC PAN PER PRI PRY SLV SUR THA TTO TZA UGA USA VEN VNM ZAF
- [ ] **je** (25): AUS BGD BRN BTN CHN IDN IND JPN KHM KOR LAO LKA MMR MYS NPL PAK PHL PNG PRK RUS SGP THA TLS TWN VNM
- [ ] **kfd** (1): IND
- [ ] **knowlesi** (6): BRN IDN MMR MYS PHL THA
- [ ] **lbrf** (5): ERI ETH SDN SOM SSD
- [ ] **liver_fluke** (12): BLR CHN KAZ KHM KOR LAO MYS RUS THA TWN UKR VNM
- [ ] **low_food_risk** (48): AND ARE AUS AUT BEL BHR BMU CAN CHE CYP CZE DEU DNK ESP EST FIN FLK FRA GBR GRL HKG IRL ISL ISR ITA JPN KOR KWT LIE LTU LUX LVA MAC MCO MLT NLD NOR NZL POL PRT QAT SGP SMR SPM SVN SWE TWN USA
- [ ] **lyme** (30): AUT BEL BLR CAN CHE CHN CZE DEU DNK EST FIN FRA GBR HRV HUN IRL ITA JPN LTU LVA MNG NLD NOR POL RUS SVK SVN SWE UKR USA
- [ ] **macaque** (15): BGD CHN IDN IND JPN KHM LAO LKA MMR MYS NPL PAK PHL THA VNM
- [ ] **malaria_high** (40): AGO BDI BEN BFA CAF CIV CMR COD COG COM ETH GAB GHA GIN GMB GNB GNQ KEN LBR MDG MLI MOZ MWI NER NGA PNG RWA SDN SEN SLB SLE SOM SSD STP TCD TGO TZA UGA ZMB ZWE
- [ ] **malaria_risk** (44): AFG BGD BOL BRA BTN BWA COL CRI DJI DOM ECU ERI GTM GUF GUY HND HTI IDN IND IRN KHM KOR LAO MEX MMR MRT MYS MYT NAM NIC NPL PAK PAN PER PHL PRK SAU SWZ THA VEN VNM VUT YEM ZAF
- [ ] **melioidosis** (19): AUS BGD BRN CHN HKG IDN IND KHM LAO LKA MMR MYS PHL PNG SGP THA TLS TWN VNM
- [ ] **meningitis_belt** (20): BEN BFA CAF CIV CMR ERI ETH GHA GIN GMB GNB MLI MRT NER NGA SDN SEN SSD TCD TGO
- [ ] **mpox_clade1** (11): BDI CAF COD COG ETH KEN MWI RWA TZA UGA ZMB
- [ ] **msf** (19): CYP DZA EGY ESP FRA GRC HRV IND ISR ITA LBY MAR MLT PAK PRT RUS TUN TUR UKR
- [ ] **oropouche** (9): BOL BRA COL CUB ECU GUY PAN PER VEN
- [ ] **paragonimus** (17): CHN CMR COL ECU IND JPN KOR LAO MEX NGA PER PHL RUS THA TWN USA VNM
- [ ] **rabies_free** (65): AIA AND ASM ATG AUS AUT BEL BMU BRB CHE CPV CYM CYP CZE DEU DMA DNK ESP FIN FJI FLK FRA FSM GBR GRD GUM HKG IRL ISL ITA JAM JPN KIR KNA LCA LIE LUX MAC MCO MHL MLT MSR MUS MYT NCL NLD NOR NRU NZL PLW PRT PYF REU SGP SHN SMR SVN SWE SYC TCA TON TUV VCT VGB WSM
- [ ] **rift_valley** (15): EGY KEN MDG MRT NER RWA SAU SDN SEN SOM SSD TZA UGA YEM ZAF
- [ ] **rmsf** (8): ARG BRA CAN COL CRI MEX PAN USA
- [ ] **sandfly_fever** (18): AFG ALB CYP DZA EGY ESP FRA GRC HRV IRN IRQ ISR ITA MAR PAK PRT TUN TUR
- [ ] **schisto** (52): AGO BDI BEN BFA BRA BWA CAF CHN CIV CMR COD COG EGY ETH GAB GHA GIN GMB GNB GNQ IDN KEN KHM LAO LBR LBY MDG MLI MOZ MRT MWI NAM NER NGA PHL RWA SDN SEN SLE SOM SSD SUR SWZ TCD TGO TZA UGA VEN YEM ZAF ZMB ZWE
- [ ] **scrub_typhus** (31): AFG ARE AUS BGD BRN BTN CHL CHN IDN IND JPN KEN KHM KOR LAO LKA MDV MMR MYS NPL PAK PHL PNG RUS SGP SLB THA TLS TWN VNM VUT
- [ ] **sfts** (4): CHN JPN KOR VNM
- [ ] **strep_suis** (6): CHN KHM LAO PHL THA VNM
- [ ] **tbe** (26): AUT BLR CHE CHN CZE DEU DNK EST FIN FRA HRV HUN ITA JPN KAZ KGZ LTU LVA MNG NOR POL RUS SVK SVN SWE UKR
- [ ] **tbrf** (24): AFG DZA ESP ETH IRN IRQ ISR JOR KAZ KEN MAR MEX MLI MRT PRT RWA SAU SEN SOM TJK TUN TZA USA UZB
- [ ] **visceral_leish** (43): AFG ALB ARG BGD BOL BRA CHN COL CYP DZA ERI ESP ETH FRA GRC HRV IND IRN IRQ ISR ITA KEN KGZ LBY MAR MLT MNE NPL PAK PRT PRY SAU SDN SOM SSD SYR TJK TUN TUR UGA UZB VEN YEM
- [ ] **west_nile** (43): ALB ARG AUT BGR BRA CAN CYP DEU DZA EGY ESP FRA GRC HRV HUN IND IRN IRQ ISR ITA KAZ KEN MAR MEX MKD MLI NGA PAK PRT ROU RUS SDN SEN SRB SVK SVN TUN TUR UGA UKR USA XKX ZAF
- [ ] **yellow_fever** (43): AGO ARG BDI BEN BFA BOL BRA CAF CIV CMR COD COG COL ECU ETH GAB GHA GIN GMB GNB GNQ GUF GUY KEN LBR MLI MRT NER NGA PAN PER PRY RWA SDN SEN SLE SSD SUR TCD TGO TTO UGA VEN

## 4. Map outlines (areas.geojson) – all hand-drawn, rough

- [ ] SW USA & northern Mexico – Coccidioides (valley fever) zone (USA; MEX) – source: CDC valley fever maps; BIA2025 T2
- [ ] Ohio & Mississippi River valleys – Histoplasma (USA) – source: CDC histoplasmosis maps; BIA2025 6.1.9
- [ ] North-east & upper Midwest USA – Lyme disease (Ixodes scapularis) (USA) – source: CDC Lyme disease maps
- [ ] South-central & south-east USA, eastern Arizona – Rocky Mountain spotted fever (USA) – source: CDC RMSF maps
- [ ] Western USA – plague & tick-borne relapsing fever foci (USA) – source: CDC plague & TBRF maps
- [ ] USA – local dengue transmission areas (Florida, south Texas, Hawaii) (USA) – source: CDC dengue
- [ ] Northern Botswana – malaria (BWA) – source: NaTHNaC; CDC Yellow Book (Namibia now uses the CDC map)
- [ ] Eastern & southern China – scrub typhus (CHN) – source: Expert
- [ ] Northern & central Argentina – dengue (ARG) – source: NaTHNaC; PAHO
- [ ] North-east Argentina (Misiones, Corrientes) – yellow fever (ARG) – source: CDC Yellow Book
- [ ] Southern France & Corsica – leishmaniasis, Toscana virus, Mediterranean spotted fever (FRA) – source: Expert; ECDC
- [ ] Spain (except Atlantic north) & Balearics – leishmaniasis, Toscana virus, Mediterranean spotted fever (ESP) – source: Expert; ECDC
- [ ] Italy (Liguria southwards, Sicily, Sardinia) – leishmaniasis, Toscana virus, Mediterranean spotted fever (ITA) – source: Expert; ECDC
- [ ] Tropical northern Australia – dengue, melioidosis, scrub typhus, JE (AUS) – source: Expert
- [ ] Argentine Pampas (Buenos Aires, Córdoba, Santa Fe, La Pampa) – Junin virus (ARG) – source: UKHSA HCID guidance page
- [ ] Argentina North (Salta, Jujuy) – Andes hantavirus (ARG) – source: UKHSA HCID guidance page
- [ ] Argentina Centro (Buenos Aires, Santa Fe, Entre Ríos) – Andes hantavirus (ARG) – source: UKHSA HCID guidance page
- [ ] Argentina Northeast (Misiones) – Andes hantavirus (ARG) – source: UKHSA HCID guidance page
- [ ] Argentine Patagonia (Neuquén, Río Negro, Chubut) – Andes hantavirus (ARG) – source: UKHSA HCID guidance page
- [ ] Southern Chile (endemic in Los Lagos) – Andes hantavirus (CHL) – source: UKHSA HCID guidance page
- [ ] Beni department, Bolivia – Machupo virus (BOL) – source: UKHSA HCID guidance page
- [ ] Rural Cochabamba & La Paz, Bolivia – Chapare virus (BOL) – source: UKHSA HCID guidance page
- [ ] Central & north-west Bangladesh (Dhaka, Rajshahi, Rangpur) – Nipah (BGD) – source: UKHSA HCID guidance page
- [ ] West Bengal, India – Nipah (IND) – source: UKHSA HCID guidance page
- [ ] Kerala, India – Nipah (IND) – source: UKHSA HCID guidance page
- [ ] Mindanao, Philippines – Nipah / Nipah-like henipavirus (PHL) – source: UKHSA HCID guidance page
- [ ] Rural hills of central & eastern China – SFTS (CHN) – source: UKHSA HCID guidance page
- [ ] Python Cave, Maramagambo Forest (Queen Elizabeth NP), Uganda – Marburg (UGA) – source: UKHSA HCID guidance page
- [ ] DRC 2026 Ebola (Bundibugyo) outbreak provinces (COD) – source: ECDC

## 4b. CDC malaria zones – auto-traced from the CDC country maps you supplied

Traced by colour from the 34 JPGs (red = chemoprophylaxis, mauve = chemoprophylaxis in rural/forested areas, orange = mosquito avoidance only, beige = none) and georeferenced from each country's outline. 94 of 95 test cities landed in the right zone. Edges may be off by ~10–20 km; city "circles" (e.g. Nairobi, Hanoi, Kathmandu) are approximated as 15 km discs. Zones are extended ~5 km offshore so coastal pins are caught. In these countries malaria is now **area-based**: a pin outside every zone lists malaria under "Not at this pin"; no pin = AREA NOT ASSESSED.

Check one or two pins in each by eye against the CDC map (choose "Malaria" above the map – the default):

- [ ] Afghanistan (rural, April–December) · [ ] Bangladesh · [ ] Bolivia · [ ] Brazil · [ ] Cambodia (rural/forested) · [ ] Costa Rica · [ ] Dominican Republic
- [ ] Ecuador · [ ] Eritrea · [ ] Ethiopia · [ ] Guatemala · [ ] Guyana · [ ] Honduras · [ ] Indonesia (chemo + rural) · [ ] Kenya · [ ] Laos
- [ ] Madagascar · [ ] Malaysia (rural) · [ ] Mauritania · [ ] Mexico · [ ] Namibia · [ ] Nepal · [ ] Nicaragua · [ ] Pakistan · [ ] Panama
- [ ] Papua New Guinea · [ ] Peru · [ ] South Africa · [ ] South Korea (rural, March–December) · [ ] Tanzania · [ ] Thailand (chemo zones also carry P. knowlesi)
- [ ] Venezuela · [ ] Vietnam (rural/forested) · [ ] Yemen

Known limits: Thailand's Koh Samui test pin fell outside the zones (small island); Mount Hagen (PNG highlands) treated as no-transmission circle.

## 4c. Seafood poisoning (CDC Yellow Book marine-toxin map) – country level

- [ ] Ciguatera (large reef fish): Caribbean, Pacific islands, USA, MEX, ESP (Canary Is.), MDG, MUS, REU, SYC, PHL, PNG, AUS, IDN, TLS
- [ ] Paralytic shellfish poisoning: 57 coastal countries read from the dots
- [ ] Amnesic shellfish poisoning: USA CAN MEX GBR IRL FRA ESP PRT DNK ITA HRV GRC CHL AUS NZL
- [ ] Neurotoxic shellfish poisoning: USA MEX NZL
These are toxins, not infections, with onset in hours – the report shows them as "beyond usual incubation" unless the meal was just before onset.

## 4d. Added from the RIPL test list (manual v31, Table 7) – geography is Expert

- [ ] Anaplasmosis – tick, wherever the `lyme` tag is
- [ ] Glanders – horse contact: Middle East, Central & South Asia, North Africa, Mongolia, China, Brazil
- [ ] EEE/WEE/VEE – mosquito: USA, Canada, Caribbean, Central & South America
- [ ] Murray Valley encephalitis – mosquito: AUS, PNG
- [ ] Ross River / Barmah Forest – mosquito: AUS, PNG, Pacific islands
- [ ] Sindbis – mosquito: FIN, SWE, RUS, ZAF
- [ ] Orf / parapoxviruses – livestock, everywhere
- [ ] Cowpox & other orthopoxviruses – cats/rodents in Europe; livestock in IND, PAK, BGD, NPL, BRA

## 4e. Added from your arbovirus, VHF and parasite tables and the melioidosis map (24 Nov 2026)

Where your tables gave no incubation period I used standard values (marked "incubation Expert" in `pathogens.csv` → source).

- [ ] Arboviruses: Bunyamwera (sub-Saharan Africa), California serogroup/La Crosse (USA, CAN), Heartland (USA), St Louis encephalitis (Americas), Spondweni (Africa), O'nyong-nyong (Africa), Banna (China, SE Asia), Colorado tick fever (USA, CAN)
- [ ] VHFs: Alkhurma (SAU, EGY – ticks, camels, sheep, raw milk), Omsk (RUS – ticks, rodents), Guanarito (VEN – rodents), Sabiá (BRA – rodents). Guanarito and Sabiá are listed as ordinary items, not HCIDs, because the HCID section only uses the UKHSA table.
- [ ] Sudan virus (SDN, UGA): already covered by "Ebola disease" in the HCID section where UKHSA lists it – UKHSA does not currently list Sudan (the country).
- [ ] Incubation changes: hantavirus now 5–40 d (was 7–42); Nipah up to 2 months (was 21 d).
- [ ] Parasites: cutaneous and mucocutaneous leishmaniasis, giardiasis, cryptosporidiosis, cyclosporiasis, cystoisosporiasis, whipworm, pinworm, lymphatic filariasis, Mansonella, onchocerciasis, loiasis, Guinea worm (TCD, SSD, MLI, ETH), taeniasis, cysticercosis, babesiosis. New exposure "Blackflies / deer flies" for onchocerciasis and loiasis.
- [ ] Melioidosis: NPL and SGP added as endemic. New tag `melioid_other` (sporadic cases or environmental isolates only): IRN PAK KEN UGA MDG HND CRI PAN COL VEN ECU BRA SLE PRI GLP MTQ TTO ABW CUW GUF SUR CIV HTI ITA. "Unconfirmed reports" countries were not added.

## 5. Rows not from UKHSA in hcid_risk.csv

- [ ] USA us_west_plague plague – Expert (CDC plague maps)

## 6. HCID table transcription

<!-- HCID-REVIEW-START -->
- [ ] HCID re-review pending: all 308 rows in `hcid_risk.csv` were last checked on 2026-11-23, against a source labelled as updated 19 Nov 2026. The UKHSA page displayed a last-updated date of 24 Dec 2026 during this audit. Review changed rows and spot-check the full table, especially countries Q–T, because the automated reader shortens long pages. The 24 Dec UKHSA page also highlights a Nipah alert in Telangana; existing area rows cover West Bengal and Kerala but not Telangana. Review the country row, area coverage and source wording before adding or changing geography. Record the reviewer, review date and source revision before changing any `checked` fields.
<!-- HCID-REVIEW-END -->

## 7. Review cadence and sign-off

- Monthly outbreak surveillance and the quarterly full clinical review are different activities. A monthly outbreak check must not be recorded as a full clinical review.
- The previous website displayed 10 Dec 2026 as the content-review date and 10 Mar 2027 as the next due date. The scope and reviewer sign-off for that earlier review were not recorded in this checklist.
- Next scheduled full clinical review: 10 Mar 2027, or earlier when UKHSA, NaTHNaC, CDC or another clinical source changes.
- Local `alerts.csv` contained one row checked 22 Dec 2026 with review due 29 Dec 2026 at the time of this audit. A 24 Dec currency spot-check found that its Ebola detail says `>11,000`, while ECDC's page updated 23 Dec reports 13,759 confirmed cases using data to 21 Dec. Named clinical review and source transcription are pending; do not advance `date_checked` merely because this discrepancy was found.
- Nipah Telangana: the current UKHSA page highlights an alert, while existing area rows cover West Bengal and Kerala but not Telangana. Review the source and geography before adding a row or polygon.
- Website, mapping and metadata changes on 24 Dec 2026 are not clinical sign-off. Clinical approval remains pending.
