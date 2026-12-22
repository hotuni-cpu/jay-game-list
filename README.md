# 🎮 재이의 게임 리스트

아이를 위한 HTML5 게임 모음이에요. 태블릿 브라우저(Chrome)에서 `index.html`을 열면 게임 목록이 나와요.

- 웹 주소 (GitHub Pages를 켰을 때): https://hotuni-cpu.github.io/jay-game-list/

## 게임 목록

| 번호 | 게임 | 파일 |
|---|---|---|
| 0 | 🗂 수호의 프로그램 리스트 | 다른 저장소로 가는 링크 |
| 1 | 🌊 뭉이의 바다 모험 | `mungi.html` |
| 2 | 🪵 나무 슬라이드 퍼즐 | `wood.html` |
| 3 | 🧩 블럭 스매쉬 | `block.html` |
| 4 | 🔨 두더지 색깔 대결 | `mole.html` |
| 5 | 🎲 세계여행 부루마블 | `bluemarble.html` |
| 6 | 🎹 별빛 피아노 | `piano.html` |
| 7 | 🍉 탱글탱글 수박 만들기 | `suika.html` |
| 8 | 🚀 별빛 우주대작전 | `galaga.html` |
| 9 | 🔢 넘버 마스터 | `number-master.html` |
| 10 | 🎈 둥실! 풍선 배달부 | `balloon.html` |
| 11 | 🍳 반짝 머지 키친 | `merge-kitchen.html` |
| 12 | 🔢 넘버 드롭 머지 | `number-drop-merge.html` |
| 13 | 🏫 양지초등학교 | `school.html` (`school-*.js`, `three.min.js` 와 함께) |
| 14 | 🟢 알록달록 칩 모으기 | `chip-sort.html` |

0번은 열린 곳에 따라 가는 곳이 달라요. GitHub 웹사이트(github.io)에서 열면 GitHub 버전 수호의 프로그램 리스트로 가고, claude.ai에서 열면 클라우드 버전으로 가요.

## 게임 시간 제한

**GitHub 버전에는 시간 제한이 없어요.** `jaey-time.js`의 `NO_LIMIT`이 `true`라서 시간을 세지 않고 시간 칸도 숨겨요.

claude.ai에 있는 클라우드 버전은 같은 파일에서 `NO_LIMIT = false`만 다르고, 하루 1시간 제한이 있어요.

- 1시간이 지나면 하던 스테이지가 끝날 때(`JaeyTime.stageEnd()`) 종료 화면이 떠요.
- 별빛 피아노는 클라우드 버전에서도 시간 제한이 없고, 피아노를 치는 시간은 하루 시간에 더하지 않아요. `piano.html`에서 `jaey-time.js`를 부르기 전에 `window.JAEY_FREE = true`를 설정해요.

## 휴대폰 폴더에 저장 (양지초등학교)

「수호의 프로그램」 노란 앱의 목록에서 재이의 게임 리스트를 열면 앱 안에서 열려요. 이때만 `jay-app.js`가 움직여서 학교 게임의 기록을 내장 저장공간의 `Download/Jay games`에 저장하고, 열 때 불러와요. 크롬이나 클로드 버전에서는 아무 일도 하지 않아요.

## 새 게임 추가하기

1. 게임 HTML 파일의 `<head>`에 `<script src="jaey-time.js"></script>`를 넣어요.
2. 스테이지가 끝날 때마다 `JaeyTime.stageEnd();`를 불러요.
3. `index.html`의 `GAMES` 목록에 한 줄을 추가해요.
   ```js
   { name: '게임 이름', url: '파일이름.html', emoji: '🎲' }
   ```
   시간 제한이 없어야 하는 게임은 `free: true`를 붙이고, 그 게임 파일에서 `window.JAEY_FREE = true`를 설정해요.
