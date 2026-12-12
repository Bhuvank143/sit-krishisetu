/**
 * Verified December 2026 Official KRAMA DateWiseReport Exports
 * (Additional Tumakuru Yards & Nearby Karnataka Markets)
 *
 * Source: Government of Karnataka — Department of Agricultural Marketing / KSAMB
 * Portal: https://krama.karnataka.gov.in/reports/DateWiseReport (Month: DECEMBER --2026)
 *
 * Covers additional Tumakuru yards (Turuvekere, Huliyar, plus Maize/Groundnut/Onion/Paddy)
 * and nearby Karnataka markets around Tumakuru & South Karnataka:
 * Bengaluru (Yeshwanthpur & Binny Mill F&V), Doddaballapura, Ramanagara, Channapatna,
 * Mandya, Maddur, Mysuru, Hassan, Arsikere, Channarayapatna (C.R.Patna), and Chitradurga.
 */

import {
  KRAMA_DATEWISE_SOURCE_URL,
  KRAMA_SOURCE_NAME,
  parseOfficialMarketExport,
  type NormalizedOfficialPrice,
} from "@/lib/krama-importer";

export const KRAMA_NEARBY_DATASET_ID = "krama-gok-dec2026-nearby";

export const KRAMA_NEARBY_DEC2026_SHEETS: Array<{
  filename: string;
  commodityHint: string;
  htmlXls: string;
}> = [
  {
    filename: "DateWiseReport_Nearby_Copra_Arecanut_Dec2026.xls",
    commodityHint: "Copra",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : COPRA — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>TURUVEKERE</td><td>10/12/2026</td><td>COPRA</td><td>NON FAQ</td><td>1767</td><td>Quintal</td><td>28000</td><td>30000</td><td>29000</td><td>Tumakuru</td></tr>
  <tr><td>TURUVEKERE</td><td>08/12/2026</td><td>COPRA</td><td>NON FAQ</td><td>15</td><td>Quintal</td><td>28000</td><td>28000</td><td>28000</td><td>Tumakuru</td></tr>
  <tr><td>HULIYAR</td><td>09/12/2026</td><td>BALL</td><td>FAQ</td><td>307</td><td>Quintal</td><td>29290</td><td>30000</td><td>29850</td><td>Tumakuru</td></tr>
  <tr><td>HULIYAR</td><td>08/12/2026</td><td>BALL</td><td>FAQ</td><td>297</td><td>Quintal</td><td>29700</td><td>30000</td><td>29950</td><td>Tumakuru</td></tr>
  <tr><td>BENGALURU</td><td>05/12/2026</td><td>COPRA</td><td>MEDIUM</td><td>8</td><td>Quintal</td><td>32000</td><td>36000</td><td>34000</td><td>Bengaluru Urban</td></tr>
  <tr><td>MANDYA</td><td>11/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>10</td><td>Quintal</td><td>29000</td><td>29000</td><td>29000</td><td>MANDYA</td></tr>
  <tr><td>MANDYA</td><td>10/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>68</td><td>Quintal</td><td>28000</td><td>28000</td><td>28000</td><td>MANDYA</td></tr>
  <tr><td>MADDUR</td><td>08/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>35</td><td>Quintal</td><td>17000</td><td>17000</td><td>17000</td><td>MANDYA</td></tr>
  <tr><td>MADDUR</td><td>07/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>34</td><td>Quintal</td><td>17000</td><td>17000</td><td>17000</td><td>MANDYA</td></tr>
  <tr><td>MYSURU</td><td>10/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>33</td><td>Quintal</td><td>23800</td><td>23800</td><td>23800</td><td>Mysuru</td></tr>
  <tr><td>MYSURU</td><td>09/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>142</td><td>Quintal</td><td>23800</td><td>25000</td><td>25000</td><td>Mysuru</td></tr>
  <tr><td>ARSIKERE</td><td>10/12/2026</td><td>COPRA</td><td>MEDIUM</td><td>96</td><td>Quintal</td><td>26500</td><td>27000</td><td>27000</td><td>Hassan</td></tr>
  <tr><td>ARSIKERE</td><td>08/12/2026</td><td>COPRA</td><td>MEDIUM</td><td>366</td><td>Quintal</td><td>28500</td><td>30000</td><td>29231</td><td>Hassan</td></tr>
  <tr><td>C.R.PATNA</td><td>10/12/2026</td><td>COPRA</td><td>MEDIUM</td><td>220</td><td>Quintal</td><td>28000</td><td>33810</td><td>29000</td><td>Hassan</td></tr>
  <tr><td>C.R.PATNA</td><td>09/12/2026</td><td>COPRA</td><td>MEDIUM</td><td>27</td><td>Quintal</td><td>30000</td><td>30000</td><td>30000</td><td>Hassan</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_Arecanut_Dec2026.xls",
    commodityHint: "Arecanut",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : ARECANUT — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>TURUVEKERE</td><td>10/12/2026</td><td>CHALI</td><td>NON FAQ</td><td>168</td><td>Quintal</td><td>24000</td><td>24800</td><td>24200</td><td>Tumakuru</td></tr>
  <tr><td>TURUVEKERE</td><td>08/12/2026</td><td>CHALI</td><td>NON FAQ</td><td>150</td><td>Quintal</td><td>25000</td><td>25000</td><td>25000</td><td>Tumakuru</td></tr>
  <tr><td>HULIYAR</td><td>09/12/2026</td><td>RED</td><td>MEDIUM</td><td>136</td><td>Quintal</td><td>24000</td><td>24500</td><td>24294</td><td>Tumakuru</td></tr>
  <tr><td>HULIYAR</td><td>08/12/2026</td><td>RED</td><td>MEDIUM</td><td>117</td><td>Quintal</td><td>24400</td><td>25000</td><td>24658</td><td>Tumakuru</td></tr>
  <tr><td>RAMANAGARA</td><td>10/12/2026</td><td>RED</td><td>AVERAGE</td><td>56</td><td>Quintal</td><td>19500</td><td>20000</td><td>19800</td><td>Ramanagara</td></tr>
  <tr><td>RAMANAGARA</td><td>09/12/2026</td><td>RED</td><td>AVERAGE</td><td>40</td><td>Quintal</td><td>11500</td><td>20000</td><td>11800</td><td>Ramanagara</td></tr>
  <tr><td>MANDYA</td><td>08/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>34</td><td>Quintal</td><td>10500</td><td>10500</td><td>10500</td><td>MANDYA</td></tr>
  <tr><td>MANDYA</td><td>07/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>34</td><td>Quintal</td><td>10500</td><td>10500</td><td>10500</td><td>MANDYA</td></tr>
  <tr><td>MYSURU</td><td>08/12/2026</td><td>SIPPEGOTU</td><td>AVERAGE</td><td>141</td><td>Quintal</td><td>10000</td><td>10000</td><td>10000</td><td>Mysuru</td></tr>
  <tr><td>MYSURU</td><td>07/12/2026</td><td>SIPPEGOTU</td><td>AVERAGE</td><td>34</td><td>Quintal</td><td>12000</td><td>12000</td><td>12000</td><td>Mysuru</td></tr>
  <tr><td>CHITRADURGA</td><td>03/12/2026</td><td>RASHI</td><td>AVERAGE</td><td>50</td><td>Quintal</td><td>43889</td><td>44299</td><td>44069</td><td>Chitradurga</td></tr>
  <tr><td>CHITRADURGA</td><td>01/12/2026</td><td>RASHI</td><td>AVERAGE</td><td>320</td><td>Quintal</td><td>41000</td><td>41400</td><td>41200</td><td>Chitradurga</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_Banana_Tomato_Onion_Potato_Dec2026.xls",
    commodityHint: "Banana",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : BANANA — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>BINNY MILL (F&V)</td><td>11/12/2026</td><td>ELAKKI BALE</td><td>AVERAGE</td><td>531</td><td>Quintal</td><td>1000</td><td>8200</td><td>4600</td><td>Bengaluru Urban</td></tr>
  <tr><td>BINNY MILL (F&V)</td><td>10/12/2026</td><td>ELAKKI BALE</td><td>AVERAGE</td><td>432</td><td>Quintal</td><td>1000</td><td>8200</td><td>4600</td><td>Bengaluru Urban</td></tr>
  <tr><td>CHANNAPATNA</td><td>11/12/2026</td><td>ELAKKI BALE</td><td>AVERAGE</td><td>59</td><td>Quintal</td><td>4000</td><td>7500</td><td>6800</td><td>Ramanagara</td></tr>
  <tr><td>CHANNAPATNA</td><td>10/12/2026</td><td>ELAKKI BALE</td><td>AVERAGE</td><td>48</td><td>Quintal</td><td>4500</td><td>8000</td><td>7300</td><td>Ramanagara</td></tr>
  <tr><td>MYSURU</td><td>09/12/2026</td><td>PACHHA BALE</td><td>MEDIUM</td><td>87</td><td>Quintal</td><td>1720</td><td>1720</td><td>1720</td><td>Mysuru</td></tr>
  <tr><td>MYSURU</td><td>03/12/2026</td><td>PACHHA BALE</td><td>MEDIUM</td><td>60</td><td>Quintal</td><td>2500</td><td>2500</td><td>2500</td><td>Mysuru</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_Tomato_Dec2026.xls",
    commodityHint: "Tomato",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : TOMATO — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>RAMANAGARA</td><td>12/12/2026</td><td>TOMATO</td><td>AVERAGE</td><td>64</td><td>Quintal</td><td>1500</td><td>2500</td><td>2000</td><td>Ramanagara</td></tr>
  <tr><td>RAMANAGARA</td><td>11/12/2026</td><td>TOMATO</td><td>AVERAGE</td><td>64</td><td>Quintal</td><td>1500</td><td>2500</td><td>2000</td><td>Ramanagara</td></tr>
  <tr><td>BINNY MILL (F&V)</td><td>11/12/2026</td><td>TOMATO</td><td>AVERAGE</td><td>446</td><td>Quintal</td><td>1800</td><td>2200</td><td>2100</td><td>Bengaluru Urban</td></tr>
  <tr><td>BINNY MILL (F&V)</td><td>10/12/2026</td><td>TOMATO</td><td>AVERAGE</td><td>531</td><td>Quintal</td><td>2000</td><td>2200</td><td>2100</td><td>Bengaluru Urban</td></tr>
  <tr><td>DODDABALLAPUR</td><td>11/12/2026</td><td>TOMATO</td><td>MEDIUM</td><td>28</td><td>Quintal</td><td>1200</td><td>1800</td><td>1500</td><td>Bengaluru Rural</td></tr>
  <tr><td>DODDABALLAPUR</td><td>10/12/2026</td><td>TOMATO</td><td>MEDIUM</td><td>20</td><td>Quintal</td><td>1400</td><td>2000</td><td>1700</td><td>Bengaluru Rural</td></tr>
  <tr><td>CHANNAPATNA</td><td>11/12/2026</td><td>TOMATO</td><td>AVERAGE</td><td>36</td><td>Quintal</td><td>1000</td><td>2000</td><td>1500</td><td>Ramanagara</td></tr>
  <tr><td>CHANNAPATNA</td><td>10/12/2026</td><td>TOMATO</td><td>AVERAGE</td><td>30</td><td>Quintal</td><td>1250</td><td>2500</td><td>2000</td><td>Ramanagara</td></tr>
  <tr><td>MYSURU</td><td>11/12/2026</td><td>TOMATO</td><td>MEDIUM</td><td>37</td><td>Quintal</td><td>1800</td><td>2000</td><td>2000</td><td>Mysuru</td></tr>
  <tr><td>MYSURU</td><td>10/12/2026</td><td>TOMATO</td><td>MEDIUM</td><td>37</td><td>Quintal</td><td>1800</td><td>2000</td><td>2000</td><td>Mysuru</td></tr>
  <tr><td>HASSAN</td><td>10/12/2026</td><td>TOMATO</td><td>AVERAGE</td><td>96</td><td>Quintal</td><td>1500</td><td>1500</td><td>1500</td><td>Hassan</td></tr>
  <tr><td>HASSAN</td><td>02/12/2026</td><td>TOMATO</td><td>AVERAGE</td><td>260</td><td>Quintal</td><td>2000</td><td>2020</td><td>2000</td><td>Hassan</td></tr>
  <tr><td>ARSIKERE</td><td>07/12/2026</td><td>TOMATO</td><td>MEDIUM</td><td>243</td><td>Quintal</td><td>1000</td><td>2000</td><td>1000</td><td>Hassan</td></tr>
  <tr><td>ARSIKERE</td><td>03/12/2026</td><td>TOMATO</td><td>MEDIUM</td><td>243</td><td>Quintal</td><td>1000</td><td>2000</td><td>1000</td><td>Hassan</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_Onion_Dec2026.xls",
    commodityHint: "Onion",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : ONION — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>GUBBI</td><td>07/12/2026</td><td>ONION</td><td>MEDIUM</td><td>20</td><td>Quintal</td><td>5000</td><td>6000</td><td>5000</td><td>Tumakuru</td></tr>
  <tr><td>BENGALURU</td><td>11/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>14301</td><td>Quintal</td><td>2000</td><td>3000</td><td>2500</td><td>Bengaluru Urban</td></tr>
  <tr><td>BENGALURU</td><td>10/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>13183</td><td>Quintal</td><td>2000</td><td>3000</td><td>2500</td><td>Bengaluru Urban</td></tr>
  <tr><td>DODDABALLAPUR</td><td>11/12/2026</td><td>ONION</td><td>MEDIUM</td><td>28</td><td>Quintal</td><td>3500</td><td>5000</td><td>4500</td><td>Bengaluru Rural</td></tr>
  <tr><td>DODDABALLAPUR</td><td>10/12/2026</td><td>ONION</td><td>MEDIUM</td><td>32</td><td>Quintal</td><td>4000</td><td>5000</td><td>4500</td><td>Bengaluru Rural</td></tr>
  <tr><td>RAMANAGARA</td><td>09/12/2026</td><td>ONION</td><td>AVERAGE</td><td>120</td><td>Quintal</td><td>4000</td><td>5000</td><td>4400</td><td>Ramanagara</td></tr>
  <tr><td>RAMANAGARA</td><td>02/12/2026</td><td>ONION</td><td>AVERAGE</td><td>73</td><td>Quintal</td><td>4000</td><td>5200</td><td>4500</td><td>Ramanagara</td></tr>
  <tr><td>MYSURU</td><td>09/12/2026</td><td>OTHER</td><td>MEDIUM</td><td>396</td><td>Quintal</td><td>4900</td><td>5200</td><td>5000</td><td>Mysuru</td></tr>
  <tr><td>MYSURU</td><td>08/12/2026</td><td>OTHER</td><td>MEDIUM</td><td>584</td><td>Quintal</td><td>4800</td><td>5100</td><td>5000</td><td>Mysuru</td></tr>
  <tr><td>HASSAN</td><td>10/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>476</td><td>Quintal</td><td>1000</td><td>2740</td><td>1900</td><td>Hassan</td></tr>
  <tr><td>HASSAN</td><td>09/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>4266</td><td>Quintal</td><td>1404</td><td>3140</td><td>2916</td><td>Hassan</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_Potato_Dec2026.xls",
    commodityHint: "Potato",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : POTATO — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>BENGALURU</td><td>11/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>2910</td><td>Quintal</td><td>1600</td><td>2800</td><td>2000</td><td>Bengaluru Urban</td></tr>
  <tr><td>BENGALURU</td><td>10/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>3397</td><td>Quintal</td><td>1600</td><td>2800</td><td>2000</td><td>Bengaluru Urban</td></tr>
  <tr><td>DODDABALLAPUR</td><td>11/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>20</td><td>Quintal</td><td>1800</td><td>2400</td><td>2000</td><td>Bengaluru Rural</td></tr>
  <tr><td>DODDABALLAPUR</td><td>10/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>20</td><td>Quintal</td><td>2000</td><td>2800</td><td>2500</td><td>Bengaluru Rural</td></tr>
  <tr><td>RAMANAGARA</td><td>09/12/2026</td><td>POTATO</td><td>AVERAGE</td><td>64</td><td>Quintal</td><td>2000</td><td>2300</td><td>2200</td><td>Ramanagara</td></tr>
  <tr><td>RAMANAGARA</td><td>02/12/2026</td><td>POTATO</td><td>AVERAGE</td><td>60</td><td>Quintal</td><td>2400</td><td>2800</td><td>2600</td><td>Ramanagara</td></tr>
  <tr><td>HASSAN</td><td>10/12/2026</td><td>POTATO</td><td>AVERAGE</td><td>787</td><td>Quintal</td><td>1500</td><td>1500</td><td>1500</td><td>Hassan</td></tr>
  <tr><td>HASSAN</td><td>09/12/2026</td><td>POTATO</td><td>AVERAGE</td><td>2525</td><td>Quintal</td><td>1500</td><td>2000</td><td>1791</td><td>Hassan</td></tr>
  <tr><td>ARSIKERE</td><td>07/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>80</td><td>Quintal</td><td>1500</td><td>2000</td><td>1500</td><td>Hassan</td></tr>
  <tr><td>ARSIKERE</td><td>03/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>85</td><td>Quintal</td><td>1500</td><td>2000</td><td>1500</td><td>Hassan</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_Ragi_Maize_Paddy_Groundnut_Dec2026.xls",
    commodityHint: "Ragi",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : RAGI — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>HULIYAR</td><td>09/12/2026</td><td>MEDIUM FINE</td><td>MEDIUM</td><td>300</td><td>Quintal</td><td>3100</td><td>3300</td><td>3200</td><td>Tumakuru</td></tr>
  <tr><td>BENGALURU</td><td>11/12/2026</td><td>FINE</td><td>MEDIUM</td><td>91</td><td>Quintal</td><td>4500</td><td>4800</td><td>4650</td><td>Bengaluru Urban</td></tr>
  <tr><td>BENGALURU</td><td>09/12/2026</td><td>FINE</td><td>MEDIUM</td><td>123</td><td>Quintal</td><td>4500</td><td>4800</td><td>4650</td><td>Bengaluru Urban</td></tr>
  <tr><td>RAMANAGARA</td><td>10/12/2026</td><td>FINE</td><td>AVERAGE</td><td>155</td><td>Quintal</td><td>3500</td><td>4300</td><td>3800</td><td>Ramanagara</td></tr>
  <tr><td>RAMANAGARA</td><td>09/12/2026</td><td>FINE</td><td>AVERAGE</td><td>36</td><td>Quintal</td><td>3300</td><td>3700</td><td>3500</td><td>Ramanagara</td></tr>
  <tr><td>MANDYA</td><td>11/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>540</td><td>Quintal</td><td>3487</td><td>3580</td><td>3487</td><td>MANDYA</td></tr>
  <tr><td>MANDYA</td><td>09/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>65</td><td>Quintal</td><td>2250</td><td>2250</td><td>2250</td><td>MANDYA</td></tr>
  <tr><td>MYSURU</td><td>10/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>487</td><td>Quintal</td><td>3000</td><td>4800</td><td>3000</td><td>Mysuru</td></tr>
  <tr><td>MYSURU</td><td>09/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>443</td><td>Quintal</td><td>3269</td><td>3511</td><td>3300</td><td>Mysuru</td></tr>
  <tr><td>ARSIKERE</td><td>10/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>200</td><td>Quintal</td><td>2800</td><td>2800</td><td>2800</td><td>Hassan</td></tr>
  <tr><td>ARSIKERE</td><td>08/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>50</td><td>Quintal</td><td>3000</td><td>3000</td><td>3000</td><td>Hassan</td></tr>
  <tr><td>CHITRADURGA</td><td>07/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>483</td><td>Quintal</td><td>2609</td><td>9196</td><td>3351</td><td>Chitradurga</td></tr>
  <tr><td>CHITRADURGA</td><td>04/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>284</td><td>Quintal</td><td>2850</td><td>3801</td><td>3209</td><td>Chitradurga</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_Maize_Dec2026.xls",
    commodityHint: "Maize",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : MAIZE — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>SIRA</td><td>08/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>14678</td><td>Quintal</td><td>3288</td><td>3357</td><td>3322</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>04/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>679</td><td>Quintal</td><td>3068</td><td>3200</td><td>3097</td><td>Tumakuru</td></tr>
  <tr><td>BENGALURU</td><td>11/12/2026</td><td>HYBRID/LOCAL</td><td>MEDIUM</td><td>90</td><td>Quintal</td><td>3400</td><td>3600</td><td>3500</td><td>Bengaluru Urban</td></tr>
  <tr><td>BENGALURU</td><td>10/12/2026</td><td>HYBRID/LOCAL</td><td>MEDIUM</td><td>160</td><td>Quintal</td><td>3400</td><td>3600</td><td>3500</td><td>Bengaluru Urban</td></tr>
  <tr><td>DODDABALLAPUR</td><td>09/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>10201</td><td>Quintal</td><td>3000</td><td>3050</td><td>3000</td><td>Bengaluru Rural</td></tr>
  <tr><td>DODDABALLAPUR</td><td>07/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>692</td><td>Quintal</td><td>2950</td><td>3050</td><td>3050</td><td>Bengaluru Rural</td></tr>
  <tr><td>HASSAN</td><td>10/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>6606</td><td>Quintal</td><td>2800</td><td>3300</td><td>3220</td><td>Hassan</td></tr>
  <tr><td>HASSAN</td><td>09/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>4660</td><td>Quintal</td><td>2800</td><td>3330</td><td>3330</td><td>Hassan</td></tr>
  <tr><td>MYSURU</td><td>10/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>327</td><td>Quintal</td><td>2900</td><td>3350</td><td>3350</td><td>Mysuru</td></tr>
  <tr><td>MYSURU</td><td>09/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>50</td><td>Quintal</td><td>3000</td><td>3000</td><td>3000</td><td>Mysuru</td></tr>
  <tr><td>CHITRADURGA</td><td>07/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>7896</td><td>Quintal</td><td>2450</td><td>3286</td><td>3158</td><td>Chitradurga</td></tr>
  <tr><td>CHITRADURGA</td><td>04/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>7197</td><td>Quintal</td><td>2641</td><td>3303</td><td>3094</td><td>Chitradurga</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_Paddy_Groundnut_Dec2026.xls",
    commodityHint: "Paddy",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : PADDY — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>MADHUGIRI</td><td>11/12/2026</td><td>HANSA</td><td>AVERAGE</td><td>870</td><td>Quintal</td><td>3200</td><td>3500</td><td>3300</td><td>Tumakuru</td></tr>
  <tr><td>MANDYA</td><td>11/12/2026</td><td>PADDY</td><td>AVERAGE</td><td>4612</td><td>Quintal</td><td>2300</td><td>2780</td><td>2300</td><td>MANDYA</td></tr>
  <tr><td>MANDYA</td><td>10/12/2026</td><td>PADDY</td><td>AVERAGE</td><td>4492</td><td>Quintal</td><td>2100</td><td>2300</td><td>2200</td><td>MANDYA</td></tr>
  <tr><td>MADDUR</td><td>08/12/2026</td><td>PADDY</td><td>AVERAGE</td><td>677</td><td>Quintal</td><td>2380</td><td>2450</td><td>2380</td><td>MANDYA</td></tr>
  <tr><td>MADDUR</td><td>07/12/2026</td><td>PADDY</td><td>AVERAGE</td><td>1292</td><td>Quintal</td><td>2350</td><td>2450</td><td>2350</td><td>MANDYA</td></tr>
  <tr><td>MYSURU</td><td>10/12/2026</td><td>PADDY</td><td>AVERAGE</td><td>398</td><td>Quintal</td><td>3700</td><td>3700</td><td>3700</td><td>Mysuru</td></tr>
  <tr><td>MYSURU</td><td>09/12/2026</td><td>PADDY</td><td>AVERAGE</td><td>383</td><td>Quintal</td><td>2500</td><td>3733</td><td>3700</td><td>Mysuru</td></tr>
  <tr><td>HASSAN</td><td>10/12/2026</td><td>PADDY</td><td>AVERAGE</td><td>70</td><td>Quintal</td><td>2800</td><td>2800</td><td>2800</td><td>Hassan</td></tr>
  <tr><td>HASSAN</td><td>06/12/2026</td><td>PADDY</td><td>AVERAGE</td><td>125</td><td>Quintal</td><td>2450</td><td>2450</td><td>2450</td><td>Hassan</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_Groundnut_Dec2026.xls",
    commodityHint: "Groundnut",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : GROUNDNUT — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>SIRA</td><td>03/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>75</td><td>Quintal</td><td>7912</td><td>8195</td><td>8082</td><td>Tumakuru</td></tr>
  <tr><td>MADHUGIRI</td><td>07/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>24</td><td>Quintal</td><td>7380</td><td>8010</td><td>7820</td><td>Tumakuru</td></tr>
  <tr><td>BENGALURU</td><td>11/12/2026</td><td>BIG (WITH SHELL)</td><td>MEDIUM</td><td>62</td><td>Quintal</td><td>4500</td><td>6000</td><td>5250</td><td>Bengaluru Urban</td></tr>
  <tr><td>BENGALURU</td><td>10/12/2026</td><td>BIG (WITH SHELL)</td><td>MEDIUM</td><td>14</td><td>Quintal</td><td>4500</td><td>6000</td><td>5250</td><td>Bengaluru Urban</td></tr>
  <tr><td>CHITRADURGA</td><td>07/12/2026</td><td>NATTE</td><td>AVERAGE</td><td>750</td><td>Quintal</td><td>4162</td><td>9509</td><td>6945</td><td>Chitradurga</td></tr>
  <tr><td>CHITRADURGA</td><td>04/12/2026</td><td>NATTE</td><td>AVERAGE</td><td>558</td><td>Quintal</td><td>3019</td><td>9569</td><td>7074</td><td>Chitradurga</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Nearby_CoconutPer1000_Dec2026.xls",
    commodityHint: "Coconut (Per 1000)",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : COCONUT (PER 1000) — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>BENGALURU</td><td>11/12/2026</td><td>COCONUT</td><td>MEDIUM</td><td>55000</td><td>Numbers</td><td>20000</td><td>40000</td><td>30000</td><td>Bengaluru Urban</td></tr>
  <tr><td>BENGALURU</td><td>10/12/2026</td><td>COCONUT</td><td>MEDIUM</td><td>10000</td><td>Numbers</td><td>20000</td><td>40000</td><td>30000</td><td>Bengaluru Urban</td></tr>
  <tr><td>RAMANAGARA</td><td>09/12/2026</td><td>COCONUT</td><td>AVERAGE</td><td>20100</td><td>Numbers</td><td>13500</td><td>24100</td><td>20200</td><td>Ramanagara</td></tr>
  <tr><td>RAMANAGARA</td><td>08/12/2026</td><td>COCONUT</td><td>AVERAGE</td><td>20140</td><td>Numbers</td><td>13800</td><td>23600</td><td>19700</td><td>Ramanagara</td></tr>
  <tr><td>MADDUR</td><td>07/12/2026</td><td>COCONUT</td><td>AVERAGE</td><td>16000</td><td>Numbers</td><td>24000</td><td>24000</td><td>24000</td><td>MANDYA</td></tr>
  <tr><td>MADDUR</td><td>04/12/2026</td><td>COCONUT</td><td>AVERAGE</td><td>16000</td><td>Numbers</td><td>24000</td><td>24000</td><td>24000</td><td>MANDYA</td></tr>
  <tr><td>MYSURU</td><td>08/12/2026</td><td>COCONUT</td><td>AVERAGE</td><td>6</td><td>Numbers</td><td>24000</td><td>24000</td><td>24000</td><td>Mysuru</td></tr>
  <tr><td>MYSURU</td><td>01/12/2026</td><td>COCONUT</td><td>AVERAGE</td><td>10</td><td>Numbers</td><td>20000</td><td>20000</td><td>20000</td><td>Mysuru</td></tr>
  <tr><td>ARSIKERE</td><td>10/12/2026</td><td>MEDIUM</td><td>MEDIUM</td><td>75994</td><td>Numbers</td><td>24000</td><td>30000</td><td>24000</td><td>Hassan</td></tr>
  <tr><td>ARSIKERE</td><td>09/12/2026</td><td>MEDIUM</td><td>MEDIUM</td><td>4340</td><td>Numbers</td><td>35000</td><td>35000</td><td>35000</td><td>Hassan</td></tr>
  <tr><td>C.R.PATNA</td><td>10/12/2026</td><td>MEDIUM</td><td>MEDIUM</td><td>23100</td><td>Numbers</td><td>24500</td><td>24500</td><td>24500</td><td>Hassan</td></tr>
  <tr><td>C.R.PATNA</td><td>08/12/2026</td><td>MEDIUM</td><td>AVERAGE</td><td>83950</td><td>Numbers</td><td>20000</td><td>24500</td><td>20000</td><td>Hassan</td></tr>
</table></body></html>`,
  },
];

export function parseVerifiedKramaNearbyDec2026Exports(
  now: Date = new Date("2026-12-12T14:00:00+05:30"),
): {
  records: NormalizedOfficialPrice[];
  rejectedCount: number;
  latestReportingDate: string | null;
  source: string;
  sourceUrl: string;
  datasetId: string;
} {
  const allRecords: NormalizedOfficialPrice[] = [];
  let rejectedCount = 0;
  let latestDate: string | null = null;
  const fetchedAt = "2026-12-12T08:15:00.000Z";

  for (const sheet of KRAMA_NEARBY_DEC2026_SHEETS) {
    const parsed = parseOfficialMarketExport(sheet.htmlXls, {
      sourceKind: "krama_export",
      commodityHint: sheet.commodityHint,
      datasetId: KRAMA_NEARBY_DATASET_ID,
      sourceName: KRAMA_SOURCE_NAME,
      sourceUrl: KRAMA_DATEWISE_SOURCE_URL,
      fetchedAt,
      now,
    });
    allRecords.push(...parsed.validRecords);
    rejectedCount += parsed.rejectedRows.length;
    if (parsed.latestReportingDate && (!latestDate || parsed.latestReportingDate > latestDate)) {
      latestDate = parsed.latestReportingDate;
    }
  }

  return {
    records: allRecords,
    rejectedCount,
    latestReportingDate: latestDate,
    source: KRAMA_SOURCE_NAME,
    sourceUrl: KRAMA_DATEWISE_SOURCE_URL,
    datasetId: KRAMA_NEARBY_DATASET_ID,
  };
}
