# CL7 工房

Honda Accord Euro R（CL7）模擬器：喺車房改裝，上馬力機，再出去練極子、拉直路、行山路，日頭夜晚都行得。iPhone 用 Safari 直接開就玩到，唔使註冊，唔使 Claude 帳號，加入主畫面之後冇網絡都開到。

![黑色 CL7 停喺車房入面](assets/card.jpg)

| 日頭嘅山路 | 夜晚嘅訓練斜路 |
| --- | --- |
| ![日頭嘅山路](assets/touge.jpg) | ![夜晚嘅訓練斜路](assets/lane-night.jpg) |

## 放上網，用 iPhone 玩

成個程式係一堆靜態檔案，冇 build 步驟，亦唔會連去其他網站。放喺任何 https 網頁寄存都行到。

用 GitHub Pages：

1. 開 repo 嘅 **Settings → Pages**。
2. Source 揀 **Deploy from a branch**，branch 揀有呢啲檔案嗰個，資料夾揀 **/ (root)**，撳 Save。
3. 等一兩分鐘，用 iPhone 開 `https://<帳號>.github.io/cl7_simulator/`。
4. Safari 撳「分享」，揀「加入主畫面」，就會全螢幕，之後離線都玩到。

私人 repo 要用 GitHub 付費計劃先開到 Pages；免費帳號要先將 repo 轉做公開。分享連結嘅預覽圖寫死咗上面個網址，如果放去第二度，改 `index.html` 入面嘅 `og:image`。

要 iOS 15 或以上。車房同街邊嘅 NVIDIA 道具要 iOS 16.4 先會出現，舊過呢個版本其他嘢照玩。

喺電腦試：

```bash
npm start
```

然後開 http://localhost:8080 。

## 點玩

**車房**：白單、黃單、紅單係三張獨立嘅工作單，各存一套改裝，隨時對比。揀一套現成嘅，或者逐樣零件改；上面六個數會即刻跟住變。撳車牌改字，跟香港自訂車牌格式：最多 8 個位（空格都計），I 會變 1，O 會變 0，Q 用唔到。右上角可以開冚、透視、入車廂同著車。分享掣會將成套改裝放入條連結。

**開車**：撳「開車」揀場地、日頭定夜晚、波箱同扭軚方法，再撳「落場」。

| 波箱 | 做法 |
| --- | --- |
| 極子＋H 波 | 三隻踏板都係撳住向下拖。撳住極子，隻手指向左右掃就轉一個波，亦可以拖波棍 |
| 加減波 | 撳「＋」「−」，電腦幫你踩極子 |
| 自動波 | 撳 D 就行，只需迫力同油門 |

扭軚可以揀自動跟線、側部手機，或者用拇指左右滑。

紅針係引擎轉數，綠色三角係波箱轉數。兩個疊埋先放晒極子，架車就唔會頓。旁邊有教練逐句提你，仲有五個練習：搵咬合點、平路起步、斜路起步、補油落波、拉到 VTEC。

| 場地 | 玩咩 |
| --- | --- |
| 訓練斜路 | 練極子，斜度可以揀平路、5%、10%、18% |
| 高速公路 | 照九號幹線（新界環迴公路）嘅真實路線同高低，70.8 km 一圈。可以揀起點，計 0–100、0–400、100–0，可以開關其他車 |
| 山路 | 照荃錦公路嘅真實路線同高低，11.4 km，最高 478 m，兩個方向都行得，計時間同分段，有入彎提示 |

夜晚嗰陣大燈係真係照路：近燈右邊有明暗線，左邊抬高少少；高燈照得遠啲，但前面有車教練會叫你收返。貓眼石淨係車燈照到先會着。

### 著車同開關

- **著車**：撳一下「著車」，匙膽由鎖轉到 ON，錶板燈逐個自檢，之後先打火。開住車撳就係熄匙。手波入咗波就要踩盡極子先著到。
- **指揮燈**：左右兩個箭嘴。轉完線或者轉完彎，軚回正就自己熄，跟真車一樣。未打燈就轉線，教練會提你。
- **開關掣**：撳轉數錶下面嘅車燈掣，拉出熄燈／細燈／大燈、高燈、霧燈、死火燈、響安同安全帶。
- **錶板燈**：十七粒燈，著咗會喺畫面上面排出嚟。撳佢、撳錶板，或者喺暫停頁揀「錶板燈號」，就可以逐個睇意思，仲可以自己試鎖匙四個位置、拉手掣、唔扣安全帶、開車門。
- 提示音可以喺設定閂咗佢。

駁鍵盤或者手掣都得：`C` 極子、`W` 油門、`S` 迫力、`A` `D` 扭軚、`1`–`6` `N` `R` 入波、`H` 手掣、`Enter` 著車、`E` `Q` 加減波、`,` `.` 指揮燈、`L` 車燈、`K` 高燈、`F` 霧燈、`G` 死火燈、`B` 響安、`V` 轉鏡頭、`Esc` 暫停。

## 原廠數據

| 項目 | 數值 |
| --- | --- |
| 長 × 闊 × 高 | 4,665 × 1,760 × 1,450 mm |
| 軸距 | 2,670 mm |
| 輪距 前 / 後 | 1,515 / 1,515 mm |
| 車重 | 1,390 kg |
| 引擎 | K20A，1,998 cc，86.0 × 86.0 mm，壓縮比 11.5 |
| 馬力 | 220 PS / 8,000 rpm |
| 扭力 | 206 N·m / 6,000 rpm |
| 波箱 | 6 前速：3.266、2.130、1.517、1.147、0.921、0.738；後波 3.583；尾牙 4.764 |
| 懸掛 | 前雙搖臂、後五連桿雙搖臂，車頭有頂巴 |
| 車呔 | 215/45R17 87W |
| 最小迴轉半徑 | 5.4 m |

來源：[Honda Fact Book](https://www.honda.co.jp/factbook/auto/ACCORD/200210/33.html)、[Honda 歷代車款網站](https://www.honda.co.jp/auto-archive/accord/4door/euro-r2008/grade-data/)、[Honda 2002 年 10 月 10 日新聞稿](https://global.honda/jp/news/2002/4021010-accord.html)。Helical LSD 同 50 mm 波棍行程出自[名車文化研究所](https://meisha.co.jp/?p=22059)。車身顏色參考 [Nighthawk Black Pearl 同 Premium White Pearl](https://ant-llc.co.jp/car/color_code/honda/accord/)，車牌格式跟[運輸署自訂登記號碼](https://www.td.gov.hk/en/public_services/vehicle_registration_mark/pvrm_application/index.html)。

原廠車喺模擬器跑出嚟嘅成績：

| | 模擬器 | 外面流傳嘅數字 |
| --- | --- | --- |
| 0–100 km/h | 7.23 秒 | 約 7.2–7.3 秒 |
| 0–400 m | 15.06 秒 | 約 15.1–15.4 秒 |

右邊係第三方資料庫嘅估算，唔係 Honda 公布嘅。扭力曲線嘅形狀、車呔抓地力同每件改裝件加減幾多，都係按常見改裝幅度估計，唔係某個牌子嘅實測。後碟尺寸同軚比搵唔到日版資料，用咗同代北美 Acura TSX 嘅數。App 入面嘅「原廠資料」有完整一張表，唔係 Honda 自己公布嘅數都有註明。

## 改裝

- **引擎**：進氣、頭段、尾喉、凸輪軸、活塞、K24 中缸、機械增壓、Turbo、ECU（VTEC 同斷油轉數可以自己較）、飛輪
- **傳動**：極子、尾牙、LSD、短行程波棍
- **底盤**：避震（車高、軟硬、前後 camber 可以自己較）、防傾桿、頂巴、車呔、迫力
- **車轆**：六款轆、六隻轆色、鮑魚顏色
- **外觀**：黑色或者白色車身、頭唇、裙腳、尾唇、尾翼、車頭蓋、H 標、頭燈色溫、晴雨擋、貼膜
- **車廂**：座椅、軚環、波棍頭、減重、中控（原廠音響或者雙 DIN 螢幕）、開機掃針

合共 36 項、107 款。引擎、傳動、底盤、車轆款式、頭尾唇、尾翼、車頭蓋、座椅同減重，會改到馬力、扭力、車重、抓地力、風阻或者重心，六個數即刻跟住變。顏色、裙腳、H 標、燈色、晴雨擋、貼膜、軚環、波棍頭、中控同錶板就淨係換樣。

## 改程式

冇用框架，亦冇 build，改完檔案重新載入就見到。

| 資料夾 | 內容 |
| --- | --- |
| `js/sim` | 引擎、極子、波箱、車呔、懸掛計算，唔掂畫面 |
| `js/data` | 原廠數據同零件表 |
| `js/car` | 用程式砌嘅車身、車廂、引擎房、車轆 |
| `js/world` | 車房、三條路、天空、夜晚嘅燈光 |
| `js/drive` | 踏板、波棍、教練、其他車、鎖匙同電器 |
| `js/ui`、`css` | 工作單、儀錶、馬力機圖表 |
| `js/audio` | 即時合成嘅引擎聲同跣呔聲 |

```bash
npm test
```

改過任何會出街嘅檔案，要更新離線清單，唔係舊版本會留喺部手機度：

```bash
npm run precache
```

## 鳴謝同授權

- 兩條路嘅走線、橋、隧道同樓宇：© [OpenStreetMap 貢獻者](https://www.openstreetmap.org/copyright)，ODbL。
- 地形高低：香港特別行政區政府地政總署 [5 米數碼地形模型](https://data.gov.hk/en-data/dataset/hk-landsd-openmap-5m-grid-dtm)。
- 車房同街邊十三件道具嚟自 [NVIDIA SimReady Assets](https://huggingface.co/datasets/nvidia/simready-assets)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。改動：減面、貼圖轉做頂點顏色、合併成 `assets/props.txt`。用咗嘅資產：`equipment_rolling_tool_chest_cabinet_combo_d01`、`furniture_workbench_standard_d01`、`serviceTool_engine_crane_a01`、`storage_tire_rack_a01`、`testingTool_wheel_balancing_machine_a01`、`tireTool_tire_changer_a01`、`vehicleSupport_floor_jack_a01`、`vehicleSupport_jack_stand_b01`、`tools_fireExtinguisher_powder_a01`、`tools_jerryCan_c01`、`drum_steel_a01`、`construction_trafficCone_29inch_a01`、`vehicle_scooter_white_a01`。
- 跣呔聲係即時計出嚟，冇用錄音。音高、泛音同起伏對照兩段真實錄音嘅量度結果嚟較：[audible-edge](https://opengameart.org/content/car-tire-squeal-skid-loop) 同 [Mike Koenig](https://opengameart.org/content/car-tire-skid-squealing)（兩段都係 CC BY 3.0）。
- [three.js](https://threejs.org/)，MIT（`vendor/three/LICENSE`）。
- [Barlow Condensed](https://github.com/jpt/barlow)，SIL Open Font License（`vendor/fonts/OFL.txt`）。

非 Honda 官方作品。Honda、Accord、Euro R、Recaro、Momo 等名稱同標誌屬各自擁有人。
