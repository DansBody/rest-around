# Refillit 原創角色企劃：10 隻肥肥小動物（2026-10-28 草案）

> **方向更新（2026-10-28，第二輪）：** 使用者想要平易近人的動物，要有 Party Animals 那種肥肥感，也不想太強調物種，
> 改成讓玩家選「頭型」。新路線是：一個共用的豆子身體＋頭型部件＋配色，10 位員工都是這套系統做出來的預設，
> 每位再搭一件招牌配件。概念表在 `head_types_v1.png`（gpt-image-bridge 生成，`--ref ref_plush_lineup.png`
> 只用來對比例）。下面的物種名單（第一版）只留作 kit 和咖啡主題的點子庫，物種本身不再採用。
> 已知 Mocha Latte 原作是倉鼠，倉鼠可以做，但要避開它的蜜桃米色、白圍兜和紫色蝴蝶結。
>
> 頭型和 sprite 圖層的對應：
> - 身後層，現有耳朵錨點就能用：ROUND、POINTED、LONG
> - 頭側前層，需要新的前景錨點：FLOPPY（耳朵垂在臉旁）、CURL（羊角）
> - 臉部前層：BEAK
> - 口鼻、腮紅：直接烘焙在身體上，當作 key 色區塊
> - 尾巴：身後層，需要新的 tail 錨點
> - 倉鼠：v1 的 ROUND 看起來像熊，需要另做一型 TINY（更小、位置更低的耳朵，加上鼓起的臉頰）
>
> 使用者看過 v1 後說「不錯耶好可愛」，身體比例和頭型方向通過。

## 10 位員工預設（草案 v2：共用身體＋頭型＋配色＋招牌配件）

| # | 頭型 | 看起來像 | 配色 | 招牌配件 | 接手 kit |
|---|---|---|---|---|---|
| 1 | TINY | 倉鼠 | 黑糖奶茶色＋奶油色肚子，丹寧藍上衣 | 兩頰塞滿咖啡豆、胸前掛一只懷錶 | Mocha Latte：咖啡因光環、時間暫停 |
| 2 | POINTED | 狐狸 | 焦糖橘＋白色口鼻和尾巴尖，奶油色上衣 | 額頭綁吸汗帶，蓬蓬的大尾巴 | Cheetie：衝刺、討厭抹茶、讀心 |
| 3 | CURL | 綿羊 | 奶泡白的毛＋拿鐵棕的臉，玫瑰粉上衣 | 羊角旁別一朵玫瑰 | Hee Hee：綻放小費、聚光燈、Tank |
| 4 | LONG | 兔子 | 淡抹茶綠＋奶白肚子，米色圍裙 | 手拿打蛋器當魔杖，腰間掛一盞小提燈 | Bbaekko：害羞、怕黑、亂念咒的狂野魔法 |
| 5 | POINTED | 三花貓 | 白底＋橘色和黑色的花斑（花紋遮罩），芥末黃上衣 | 頭上推著護目鏡、腰間有工具袋 | Oritokki：看出快壞的設備（貓最懂東西什麼時候會掉） |
| 6 | FLOPPY | 狗 | 拿鐵棕＋深濃縮色的垂耳，白色上衣 | 丹寧藍領巾 | TATA：護衛，粗魯客人推不動牠 |
| 7 | BEAK | 企鵝 | 深烘焙咖啡色＋白肚子，冰藍色條紋圍巾 | 頭頂一顆插著吸管的冰塊 | RJ：冷飲做得快、肚子貼地滑行送餐 |
| 8 | ROUND＋眼罩花紋 | 浣熊 | 柔灰＋深灰眼罩和環紋尾巴，芥末黃上衣 | 洗碗巾 | Chimmy：洗杯快（浣熊愛洗東西） |
| 9 | ROUND | 熊 | 蜂蜜燕麥色＋奶油色口鼻，蘋果綠上衣 | 一隻烤箱手套 | BBOOGYULI：烘焙加速 |
| 10 | BEAK＋耳羽 | 貓頭鷹 | 深烘焙棕＋奶油色臉盤，薰衣草灰上衣 | 小月亮徽章 | BAMGEUT：夜班，晚上 7 點後變快 |

陣容 v1：`staff_lineup_v1.png`（`--ref head_types_v1.png`）。縮成遊戲大小的粗略預覽在 `staff_lineup_v1_54px.png`：
用 BOX 縮到約 58 px 高再減成 24 色，只是近似，不是真的 bake 結果。
- 縮小後辨識度好的：狐狸、兔子、三花貓、企鵝、浣熊、狗、貓頭鷹。頭型輪廓加上一大塊主色就撐得住。
- 1 倉鼠、9 熊、3 綿羊的臉都是暖棕色加圓頭，縮小後幾乎分不出來。倉鼠的耳朵還是熊耳，咖啡豆也只像臉頰上的貼片。
- 小配件縮小後大多會消失：懷錶、烤箱手套、月亮徽章，連工具袋都看不太到。能留下來的是長在輪廓上的東西：
  吸汗帶、冰塊吸管、圍巾、領巾、護目鏡。招牌特徵要放在頭上或輪廓上，或者是一大塊顏色。
- 整排暖棕色偏多（1、3、6、7、9、10），Y2K 那 30% 的糖果粉彩不夠。

陣容 v2：`staff_lineup_v2.png`（`--ref staff_lineup_v1.png`），縮小預覽在 `staff_lineup_v2_54px.png`。修改內容：
- 1 倉鼠：改成黃金鼠的雙色（白臉白肚＋金杏色背），耳朵更小，臉頰往兩側鼓，懷錶換成頭頂的鬧鐘髮夾。
- 3 綿羊：羊毛更白更大，臉改成淡粉米色，玫瑰放大到頭頂。
- 4 兔子：打蛋器和提燈都放大。
- 5 三花貓：拿掉工具袋。
- 8 浣熊：洗碗巾改綁在頭上當頭巾。
- 9 熊：改成粉藍色的「藍莓牛奶」，綁白色烘焙頭巾，拿掉烤箱手套。
- 10 貓頭鷹：改成伯爵茶藍灰，戴一頂尖端有月亮的睡帽。

v2 縮小後的狀況：10 隻都分得開了，配件也都還看得到。剩下的小問題：
- 倉鼠的咖啡豆縮小後像兩顆多出來的黑眼睛，3D 時可以把豆子改成淺一點的烘焙色，或拿掉。
- 倉鼠和狐狸都是橘色系，但輪廓差很多（寬臉頰 vs 尖耳），問題不大。
- 貓頭鷹的耳羽被睡帽蓋住了，輪廓跟企鵝有點像，靠藍灰色和睡帽區分。

使用者看過 v2：倉鼠的臉太扁，其他都 OK。倉鼠三視圖 `hamster_turnaround_v1.png`（`--ref staff_lineup_v2.png`）：
頭改成圓頂、臉頰收在圓輪廓裡、拿掉咖啡豆。正、側、背三張都沒戴配件，可以直接拿去建模；鬧鐘髮夾另外畫在旁邊。
新舊縮小對照在 `hamster_v2_vs_v3_54px.png`。

## 招牌配件：一開始就有，但做成獨立的一層（2026-10-28 使用者確認）
**技能跟著角色走，不跟著配件走**（`KITS` 是按角色存的）。配件是技能的象徵，不是技能的來源：
玩家換戴別的帽子後，技能照樣能用，時裝一直只是外觀。技能發動時配件會跟著動，用程式寫動作，
例如時間暫停時鬧鐘指針停在 XII、晚上 7 點後提燈和睡帽的月亮發光、衝刺時吸汗帶往後飄。
就算玩家換上別的帽子，大絕演出裡還是會叫出原本的招牌配件。

招牌配件是角色的一部分，入隊時就戴著，也跟 kit 綁在一起：鬧鐘＝時間暫停、提燈＝怕黑、睡帽＝夜班。
它不算時裝背包裡的道具：不能買、不能轉給別人，也不佔「一件道具只能一個人戴」的名額。
技術上分三種：
- **烘在身體上**：倉鼠的臉頰、狐狸和浣熊的尾巴、三花的花紋、浣熊的眼罩、綿羊的羊毛。這些是頭型或配色的一部分，不會拿下來。
- **頭頂層**：鬧鐘髮夾、吸汗帶、玫瑰、護目鏡、浣熊頭巾、烘焙頭巾、冰塊吸管、睡帽。
  跟時裝的 head 槽用同一個錨點。玩家戴上別的帽子時，招牌就讓位；head 槽空著時，招牌會自己回來。
  這要等 sprite 版的時裝系統（PLAN.md 第 6 步，還沒做）。在那之前，招牌就當作那位角色固定的頭頂圖層。
- **脖子和手**：狗的領巾、企鵝的圍巾放 neck 槽，規則跟上面一樣。
  兔子的打蛋器和提燈走手持道具，跟杯子一樣維持 3D（已經決定）。
3D 建模時，身體和招牌配件要分開做，才能分開 bake。

## 3D：共用身體 CastBase（2026-10-28）
- 三視圖 `base_body_views_v1.png`，切成 `meshy_views/base_{front,side,back}.png`。光滑軟膠、沒有耳朵，
  三塊平塗色：灰毛、白色口鼻／肚子／腳底、藍色上衣（之後當換色遮罩）。
- Meshy 任務 `01a1825d-033e-7383-bd49-c4b6e6f36f49`：meshy-7.1 多圖轉 3D，貼圖 2K，同一個任務裡就重拓樸到 12k 面，
  共 30 點，重拓樸已含在內。成品在 `meshy/base_body_remesh.glb`，10,099 個頂點、12,194 個三角面，高 1.90。
- `tools/build_character.py` 新增 `cast_base`（輸出 `CastBase.gltf`）：沿用 guest_b 的骨架，多一根 tail 骨，
  `face_width: 0` 保留原本的臉形，scale 1.1。還沒放進 manifest，遊戲裡還用不到。
- 在 `tools/charpreview.html` 檢查過 Idle、Walk、Sit、Carry、Cheer、Nap，沒有撕裂，尾巴會跟著動。
  比對圖在 `castbase_preview_v1.jpg`：最左邊是 GuestB，右邊四隻是 CastBase 掛上 ears.js 的 round/cat/dog/bunny 耳朵。

## 頭型部件（2026-10-28）
- CastBase 加了兩根不蒙皮的錨點骨：`face`（口鼻前端）和 `crown`（頭頂）。
- `src/ears.js` 新增四型：`tiny`（倉鼠小耳＋臉頰）、`curl`（羊角＋羊毛）、`beak`（嘴喙）、`owl`（耳羽＋小鉤嘴）。
  部件可以掛在 ear、face 或 crown 骨上。顏色可以指定 fur、inner、light，或直接給固定色。
  `addEars(root, style, fur, { size, light })`：`size` 會縮放所有部件，CastBase 用 1.35。
  舊的三參數呼叫行為完全不變，guest_b、bake.html 和遊戲都不受影響。新的四型也還沒加進 `EAR_STYLES`。
- `tools/charpreview.html` 新增 `&size=`、`&light=`、`&coat=毛.淺色.上衣`（不帶 # 的 hex）。
  其中 coat 只在預覽裡把 CastBase 貼圖的三塊顏色換掉。遊戲的 `models.js` 還沒有改，那是三區換色那一步的事。
- 10 位預設的 3D 預覽在 `castbase_presets_v1.jpg`（Idle，size 1.35）。
  - 第一排：倉鼠、狐狸、綿羊、抹茶兔、三花貓
  - 第二排：狗、企鵝、浣熊、熊、貓頭鷹
- 還差的部分：
  - 花紋：浣熊眼罩加環紋尾巴、三花斑、狗的深色垂耳、企鵝白臉。沒有花紋時，浣熊看起來就是灰熊，三花就是白貓。
  - 貓頭鷹的耳羽看起來像貓耳，需要臉盤，耳羽也要更像羽毛、往外翻。
  - 狐狸、浣熊需要長尾巴，現在全部都是圓球短尾。
  - 招牌配件都還沒做。

**下一步待辦：**
- bake 的換色要從兩塊（毛、上衣）擴充成三塊（毛、肚子、上衣），再加花紋：眼罩、三花、雙色背。
- sprite 要補臉前和尾巴的錨點，加上招牌配件的頭頂圖層。
- CastBase 比 GuestB 寬很多，約 1.9 單位，sprite 大約 45 px 寬，還在 64 px 格子內。
  但要確認坐在椅子上、走過櫃檯時會不會穿模。

用來取代現在的 10 位 IP 角色（`UNIQUE_MODELS`）。照 2026-10-28 的決定走現有 plush 管線：64×80 cell、
build_character.py、bake.mjs、SpriteView。kit 綁在職務上，跟著角色搬到新動物身上（`KITS` 在 src/data.js，
戰鬥卡片在 src/battle/data.js）。

## 刻意避開的物種與造型
- 現有角色已經佔走：熊（Mocha Latte、Hee Hee）、獵豹、白老虎、兔子、羊駝、小狗。
- 常見 IP：貓（Hello Kitty、Pusheen、Neo）、狗（Pompompurin、Cinnamoroll、Frodo）、兔（Molang、Miffy）、
  鴨（Sally、Tube）、粉狐（LinaBell）、小熊貓（烈子）、浣熊（Tom Nook）、鴿子咖啡師（Brewster）、
  倉鼠（Hamtaro）、天竺鼠（天竺鼠車車）、海獺（Chiikawa 的 Rakko）、青蛙（Keroppi）。
- 規則：每隻都要有自己的物種、主色和一個「54 px 也看得出來」的招牌特徵，而且招牌特徵要跟咖啡店有關。

## 名單

| # | 物種 | 暫名 | 咖啡主題 | 主色 | 招牌特徵 | 接手 |
|---|---|---|---|---|---|---|
| 1 | 樹懶 | Pausa | 摩卡 | 摩卡棕＋奶泡米白，眼周有深咖啡色斑 | 長手臂抱著一個小摩卡壺當枕頭，眼睛半閉 | Mocha Latte：咖啡因光環、時間暫停（Support、時鐘大絕）。牠慢到連時間都會停下來等牠 |
| 2 | 雪貂 | Hazel | 榛果拿鐵 | 榛果金棕，白色臉罩，尾巴尖是深色 | 圓滾滾的長條身體，額頭綁一條吸汗帶 | Cheetie：衝刺、討厭抹茶、讀心（Striker、撲擊）。雪貂的「戰舞」就是牠的 zoomies |
| 3 | 河馬 | Rosetta | 玫瑰拿鐵 | 灰玫瑰粉＋奶油色荷葉領 | 大口鼻，頭頂一朵拉花葉形的花，像歌劇女伶 | Hee Hee：綻放小費、聚光燈（Tank 前排、花瓣、謝幕） |
| 4 | 刺蝟 | Crumb | 可頌 | 酥皮金黃的刺＋奶白色臉和肚子 | 刺是一層層的可頌紋路，受驚就捲成一顆可頌，手上提一盞麵包燈籠 | Bbaekko：害羞（只愛廚房）、怕黑（所以提燈）、亂念咒的狂野魔法（Caster） |
| 5 | 河狸 | Tamper | 濃縮填壓器 | 太妃糖棕＋丹寧藍工作圍裙 | 大門牙，扁平的尾巴像填壓器底座，圍裙口袋插著小扳手 | Oritokki（目前沒有 kit）。建議 kit：看出快壞的設備、修理、保護同事 |
| 6 | 綿羊 | Puff | 奶泡 | 奶泡白的毛＋拿鐵棕的臉和腳 | 一身綿密奶泡毛，頭頂有一個拉花愛心旋 | TATA。新 kit 提案：清潔時拿毛當撢子，戰鬥時放「奶泡護盾」 |
| 7 | 海豹 | Frappé | 冰沙 | 冰藍灰＋白肚子，臉頰有斑點 | 頭頂一塊冰塊插著吸管，拿鰭當腳 | RJ。新 kit 提案：冷飲做得快、肚子貼地滑行送餐、戰鬥時凍住敵人 |
| 8 | 水獺 | Macchi | 焦糖瑪奇朵 | 焦糖橙棕＋奶油色口鼻 | 胸前抱一顆咖啡豆（像水獺抱石頭），尾巴有焦糖淋醬紋 | Chimmy。新 kit 提案：洗杯快（水獺愛洗東西），牽手的同伴會加速 |
| 9 | 犰狳 | Cacao | 可可 | 可可紅棕的殼＋粉膚色肚子 | 背殼一節一節像巧克力磚，可以捲成球 | BBOOGYULI。新 kit 提案：粗魯客人推不動牠，戰鬥時捲成球滾過去 |
| 10 | 貘 | Goma | 黑芝麻拿鐵 | 前半身炭黑＋後半身芝麻牛奶白（貘天生的配色） | 短短的象鼻，身體前黑後白 | BAMGEUT。新 kit 提案：夜班，晚上 7 點後變快（跟刺蝟剛好相反）。傳說貘會吃掉惡夢，所以也能安撫客人 |

## 管線注意事項
- 海豹沒有腿，但現有 clip 需要 leg_l/leg_r。做法是把短鰭當腳（Walk 動作會變成小碎步），或改用其他物種。
- 河馬、犰狳的頭身比例偏寬，概念圖要對齊現在 plush 的高度（頭頂大約在 cell 的 74 px 處，身高約 54 px），
  不要畫得比 Mocha Latte 寬太多。
- 物種特徵（耳朵、尾巴）在 sprite 上會很小，主色要撐得住：10 隻的主色在色環上要錯開。

## 路線改成「員工各自用 Meshy 建模」（2026-10-28，使用者決定下重本）
- 10 位員工每隻都用 Meshy 單獨建模（每隻約 30 點，重拓樸已含在內），追求跟概念圖一樣的形象。
  CastBase＋頭型部件留給客人、序章的灰色路人和之後的捏人。
- **重複利用的方式：生成有顏色的模型，再用程式分區換色。** 不生無色的，因為臉部細節要靠 Meshy 畫。
  三視圖的規則：每隻最多 4 區平塗色（主毛、淺色毛、上衣，有需要再加一區花紋），不用漸層；
  眼睛、鼻子、腮紅、耳朵內側用不會跟分區混到的顏色，換色時保持不動。
  分區方法：每個 texel 歸到「離它最近的區域參考色」那一區，距離越遠權重越低（smoothstep 40～75），
  再乘上 texel 自己的亮度。參考色要從貼圖實際量，Meshy 會把顏色調得比 prompt 更飽和、更深。

### 第一隻：倉鼠 CastHamster（試做）
- 建模用三視圖 `hamster_views_v1.png`（不戴配件，平塗：杏色毛、白臉白肚、丹寧上衣），切圖在 `meshy_views/hamster_*.png`。
- Meshy 任務 `01a1826f-031f-7013-b6ad-10ec56de1b01`，30 點，成品在 `meshy/hamster_remesh.glb`，12,097 面。
- `build_character.py` 的 `cast_hamster` 會輸出 `CastHamster.gltf`：耳朵在模型上、有蒙皮，另外有 tail、face、crown 骨。
  Idle、Walk、Sit、Cheer、Nap 都檢查過，正常。
- 貼圖量到的參考色：毛 #f4a042、淺色 #fcfaf2、上衣 #1e4880。寫在 `tools/charpreview.html` 的 `REFS`。
- `hamster_recolor_v1.jpg`：原色、灰色（序章版）、芋頭紫配檸檬、可可、草莓牛奶。眼睛、鼻子、腮紅、耳朵內側都保持不變。
- `hamster_compare_54px.png`：縮成遊戲大小，從左到右是概念圖、CastBase 版、Meshy 版。Meshy 版明顯更接近概念圖，差別只剩鬧鐘。
- 遊戲端還沒接：manifest、`models.js` 依角色參考色分區、bake 的 key 色、鬧鐘髮夾配件。

### 其餘 9 隻（2026-10-28 完成 3D）
- 建模三視圖 `{fox,sheep,rabbit,calico,dog,penguin,raccoon,bear,owl}_views_v1.png`。
  prompt 在 `prompts/*.txt`，批次腳本是 `prompts/run_views.sh`，以 `refs/concept_<n>.png` 和 `hamster_views_v1.png` 當參考。
  切圖用 `prompts/split_views.py`。三花的背面圖左右畫反了，切完後另外鏡像修正。
- 為了讓分區分得開，有幾隻改了衣服顏色：狐狸改燕麥米、三花改天空藍、狗改奶油黃、熊改草莓粉、貓頭鷹改薄荷綠。
  兔子改穿米色圍裙，企鵝沒穿衣服。
- Meshy 任務（每隻 30 點，共 270 點，餘額約 341，11/1 會補 671）：
  fox `01a18278-bf62…`、sheep `01a18278-c80e…`、rabbit `01a18278-cf8b…`、calico `01a18278-226d…`、dog `01a18278-2b11…`、
  penguin `01a18278-3226…`、raccoon `01a18278-dabd…`、bear `01a18278-e5bf…`、owl `01a18278-efa5…`（完整 id 寫在 build_character.py 的註解裡）。
- `prompts/derive.py` 會從寬度剖面自動推算骨架：手臂取第一段連續變寬的區域，脖子取最窄處，face 取最前方的點。
  耳朵和尾巴手動指定。各隻的 scale 讓「不含耳朵的頭頂」跟倉鼠一樣高；
  兔子的上限是 1.42，否則連耳朵整隻太高，放不進 80 px 的格子，所以兔子的身體略小。
- 10 隻都在 charpreview 檢查過 Idle、Cheer、Walk，沒有撕裂，尾巴和耳朵會跟著動。
  - 彩色陣容：`cast_meshy_v1.jpg`
  - 灰色序章版：`cast_meshy_grey_v1.jpg`
  - 跟概念圖縮成 54px 的比較：`concept_vs_meshy_54px.png`
- 分區參考色都寫在 `tools/charpreview.html` 的 `REFS`。已知有三組顏色會互相干擾，進遊戲時要用「顏色＋3D 位置」來判斷：
  - 浣熊的深灰花紋、三花的深棕斑，跟黑眼睛太接近 → 眼睛只在臉上的高度範圍內才算
  - 熊的粉色上衣跟腮紅幾乎同色 → 上衣只在軀幹高度範圍內才算
- 下一步：
  - 招牌配件（簡單的用程式或 Blender 做，鬧鐘、護目鏡、提燈用 Meshy）
  - 接進遊戲：manifest、`models.js` 依角色分區、bake 成 sprite
  - 決定 10 隻怎麼取代現有角色 id 和 kit 對應（存檔遷移）

## 接進遊戲（2026-10-28，未 commit）
- 做法：**沿用舊的角色 id，只換模型**。`assets/manifest.json` 裡那 10 個角色條目的 `file` 改指向 `Cast*.gltf`，
  hand 一律用 hand_r（oritokki 原本只有一隻左手），trayPos 改成 [0,0.78,0.85]（兔子用 [0,0.7,0.77]），desc 也改寫。
  因為 id 不變，存檔、KITS、戰鬥、伺服器都不用動。對照如下：
  mochalatte→倉鼠、cheetie→狐狸、heehee→綿羊、bbaekko→兔子、oritokki→三花、
  tata→狗、rj→企鵝、chimmy→浣熊、bboogyuli→熊、bamgeut→貓頭鷹。
- 10 張 sprite 都重新 bake 過，蓋掉了舊的 IP sprite（舊檔在 git 裡，可以還原）。對照圖：`sprites_v1.png`。
  綿羊的上衣和羊角被 k-means 合併成同一個顏色，所以加了 `spriteKeep ['#b04848','#906018','#000000']`。
  spriteKeep 要填「受光後」的顏色，可以用 `--keep` 保留原始 frame，從 `%TEMP%/refillit-bake/<id>/cell_*.png` 量。
- 遊戲內畫面（`index.html?offline`，像素模式）：`ingame_v1.jpg`。「選一位夥伴」卡片和咖啡廳裡都已經是新角色。
- **名字（使用者 2026-10-28）：之後所有角色的名字都由玩家自己取，招募來的也一樣。**
  所以 UNIQUE_NAMES 只會當成預設名稱，例如「倉鼠」。目前畫面上還是舊的 IP 名字。
- 還沒做：
  - 取名功能：選夥伴時、招募時取名，存在員工資料裡
  - 把 KITS 文字裡的舊角色名或物種名改掉（例如 Cheetah Sprint）
  - 大絕的靜態切圖 `assets/battle/cutin/mochalatte.webp` 還是舊 IP 的圖
  - 招牌配件
  - models.js 依角色分區換色
  - 3D（非像素）模式還沒看

## 取名（2026-10-28，未 commit）
- `UNIQUE_NAMES` 改成物種預設名：Hamster／Bunny／Sheep／Fox／Calico／Puppy／Penguin／Raccoon／Bear／Owl，
  zh-TW 翻成 倉鼠／兔子／綿羊／狐狸／三花貓／小狗／企鵝／浣熊／熊／貓頭鷹。
- `src/staff.js`：
  - `defaultName(model)`、`cleanNick(v)`：去頭尾空白、最多 12 字，空字串視為 null。
  - `NICK_MAX`。
  - `Staff.nick` 和 `setNick(v)`：有 nick 就顯示 nick，沒有就顯示預設名。
  - `makeStaff(game, role, model, nick)`。
- 存檔多一個 `nick` 欄位。舊存檔的 `name` 存的是舊 IP 名字，所以載入時不讀它，只看 `nick`。伺服器不檢查名字，不必升 BALANCE_VERSION。
- 介面：
  - 選夥伴卡片：多了「幫牠取個名字」欄位，按鈕文字會跟著變成「和 X 一起開店」。
  - `setStarter(model, nick)`：只有夥伴用這個名字，另一位維持預設名。
  - 雇用頁：多了名字欄位，接到 `eco.hire(role, model, nick)`。
  - 服裝頁、轉職頁：多了「名字」欄位，可以改名。
  - `ui.js`：游標在面板的文字輸入框裡時，面板不會自動重繪。
- 瀏覽器實測過：新遊戲取名、改名後重新整理、`makeStaff` 的邊界情況。雇用頁這次沒有實際點過，因為 Lv1 名額已滿。

## 換色（2026-10-28，未 commit；使用者決定：換色＋取名，一種一隻）
- `tools/cast_regions.py`：產生 `cast_<n>_regions.png`（紅＝毛、綠＝衣服、藍＝淺色），以「顏色＋3D 高度」判斷，
  衣服只算到脖子為止，所以熊的腮紅不會被當成衣服。同時把實際量到的參考色寫進 manifest 的 `recolor`、
  分區圖路徑寫進 `regions`，並設 `spriteColors: 16`。
  花紋、羊角、嘴喙、眼睛、腮紅都不屬於任何一區，所以不會被換色。企鵝沒有衣服，只有毛和淺色兩區。
- 3D：`models.js` 載入分區圖，`regionMasks` 和 `recolorTexture` 依分區圖換色；`charview` 會把 light 一起傳下去。
- Sprite：
  - `bake.html` 依分區圖畫灰色 key 和遮罩（藍色＝light），cast 角色不另外 bake 客人用的耳朵；
    戰鬥動作的 frame 現在也會產生遮罩（原本漏掉，會讓整張 sheet 被當成沒有 key）。
  - `pixelize.py` 依 manifest `recolor` 啟用 fur／shirt／light 三區，light 的標記色是 (128,255,b)。
  - `spriteview` 依每個 key 區，用 `look[區]`；沒有設定的區域用參考色，也就是原色。
- 存檔：`look.fur/light/shirt` 是 #rrggbb，`sanitizeLook` 會驗證格式。looks.js 提供 `COAT`、`withCoat(look, coat)`，
  還有給序章用的伏筆 `castGrey()`：回傳灰色配色，套用後 3D 和 sprite 都會變灰，再套原色就會恢復。
- 介面：`panels.js` 的 `coatPicker(model, coat, pick)`，色票定義在 `CAST_COLORS`（data.js），每列第一顆虛線框是原色。
  用在三個地方：
  - 選夥伴卡片：`setStarter(model, nick, coat)`
  - 雇用頁：`eco.hire(role, model, nick, coat)`
  - 服裝頁：選了立刻套用
- 驗證：
  - `sprites_recolor_v1.png`：上排原色、下排同一組換色，花紋和眼睛都保持不變。
  - `coat_pick_v1.jpg`：選夥伴卡片。
  - 遊戲內實測過服裝頁換色（3D 頭像和像素 sprite 都會變）、新遊戲選粉藍小狗，以及 sanitizeLook。
  - 雇用頁沒有實際點過（Lv1 名額已滿）。
- 已通知序章 session（local_5e06a9ca），請它改寫 pickCard 時保留取名和換色這兩步。

## 調色盤與染料（2026-10-28，未 commit；使用者：「照提案做」）
- 資料（data.js）：
  - `PALETTE_CENTRE`：本店色，一開始就能用。內容是原色，加上奶油白、淺灰、灰、深灰、拿鐵、可可、丹寧。
  - `PALETTE_WELLS`：8 格，各 6 色，各綁一個街區 lot。
    n 小麥（麵包店）、nw 花瓣（花店）、w 丹寧（書店）、ne 黑膠（唱片行）、sw 泡泡（自助洗衣）、
    e 布料（裁縫店）、s 菜園（蔬果店）、se 車鈴（單車行）。
  - `DYES`：6 種特殊色（拿鐵奶泡、濃縮咖啡、夜班藍、鉻銀、克立瑪金、薄荷巧克力）。
- 規則（src/palette.js）：
  - `wellOpen(state, well)`：依 state.street.restored 判斷，不另外存。
  - `cleanDyes`：存檔清理。state.dyes 是已取得的染料 id，新遊戲是 []。
  - `unlockDye(game, id)`：取得後永久保留、不會用掉，取得時跳 toast。**委託和戰鬥獎勵還沒有呼叫它。**
- UI（panels.js `coatPicker(g, model, coat, pick)`）：
  - 上方是區域分頁（毛色／肚子／衣服，各帶目前顏色的小圓點）。
  - 中間是圓形色盤：中心井畫原色，外圈 8 格依順時針排列；鎖住的格子是灰色斜紋加鎖頭，點下去會提示「復原{店名}就能填滿這一格」。
  - 下方是目前那一格的 6 色；中心井的第一顆虛線框是原色。
  - 最下面是染料列，還沒有染料時顯示「在委託和外出時找到」。
  - 截圖：`palette_ui_v1.png`。
- 實測過：
  - 一開始只有中心井能選。
  - `restoreLot('w')`、`restoreLot('nw')` 後丹寧和花瓣兩格亮起來。
  - `unlockDye('chrome')` 連續呼叫兩次不會重複。
  - 選丹寧色後，3D 頭像和 sprite 都換了顏色。
- 測試存檔副作用：這個本機測試存檔（127.0.0.1:8000 的 localStorage）已經復原了 w、nw 兩個街區。
