// Draws the artwork for the eight films. Each scene is 1600x900 for the cinema screen;
// the poster is the middle 600x900 of the same drawing. Run with: npm run art
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = join(import.meta.dirname, '../public/art');
const each = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
// Repeatable scatter, so running the script twice gives the same picture.
const scatter = (i, salt, max) => { const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5; return Math.round((x - Math.floor(x)) * max); };
const stars = (count, colour, height = 480) => each(count, (i) =>
  `<circle cx="${scatter(i, 1, 1600)}" cy="${scatter(i, 2, height)}" r="${1 + scatter(i, 3, 3)}" fill="${colour}" opacity="${0.35 + scatter(i, 4, 60) / 100}"/>`);
const sky = (...colours) => `<linearGradient id="sky" x2="0" y2="1">${colours.map((c, i) => `<stop offset="${i / (colours.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const ground = '<path fill="url(#sky)" d="M0 0h1600v900H0z"/>';
// Starts a new moving layer. depth is how far it shifts with the camera; the rest is read by public/js/films.js.
const layer = (motion) => `<!--${JSON.stringify(motion)}-->`;
const palm = (x, y, size, colour) => `<g transform="translate(${x} ${y}) scale(${size})" fill="${colour}">
  <path d="M-9 0C-6-90 6-170 30-250l12 4C22-165 12-85 11 0z"/>
  ${[-168, -140, -100, -62, -28, 8].map((a) => `<path transform="translate(36 -248) rotate(${a})" d="M0 0C40-34 100-34 150 14 100-4 50-2 0 8z"/>`).join('')}</g>`;

const scenes = {
  train: {
    defs: sky('#0b2338', '#17506a', '#e8925a'),
    body: `${stars(70, '#ffe9c4', 380)}
      ${layer({'depth': 0.15})}<circle cx="800" cy="300" r="150" fill="#ffe2a8"/><circle cx="755" cy="262" r="22" fill="#f3cd86"/><circle cx="850" cy="340" r="34" fill="#f3cd86"/><circle cx="838" cy="240" r="13" fill="#f3cd86"/>
      ${layer({'run': -9, 'depth': 0.3})}<path fill="#1c5563" d="M0 520 190 400l170 90 210-130 210 120 230-110 220 130 170-60v440H0z"/>
      ${layer({'run': -26, 'depth': 0.4})}<path fill="#0f3a45" d="M0 610 260 520l260 90 280-80 300 90 260-100 240 90v300H0z"/>
      ${layer({'run': -190, 'depth': 0.5})}<g fill="#c8623c"><path d="M0 560h1600v46H0z"/>${each(9, (i) => `<path d="M${i * 200 - 20} 600h200v300h-50V730a58 58 0 0 0-116 0v170h-34z"/>`)}</g>
      <g fill="#8f3d2a">${each(9, (i) => `<path d="M${i * 200 - 20} 600h14v300h-14z"/>`)}<path d="M0 600h1600v10H0z"/></g>
      ${layer({'bob': [2, 1.5, 0.35], 'depth': 0.55})}<g><path fill="#101d2b" d="M960 556V442q0-30 30-30h96l54 74v70z"/><path fill="#ffd166" d="M1056 432h26l32 44h-58z"/><circle cx="1130" cy="520" r="12" fill="#fff3cf"/><path fill="#fff3cf" opacity=".28" d="m1138 512 470-120v230l-470-94z"/>
      ${each(4, (i) => `<path fill="#a92f2b" d="M${708 - i * 244} 420h236v128H${708 - i * 244}z"/><path fill="#7c1f22" d="M${708 - i * 244} 420h236v16H${708 - i * 244}z"/>${each(4, (w) => `<path fill="${i === 0 && w === 1 ? '#0b1620' : '#ffd166'}" d="M${728 - i * 244 + w * 52} 454h36v42h-36z"/>`)}`)}
      <path fill="#0b1620" d="M0 546h1140v14H0z"/><path fill="#ffd166" d="M790 496v-16q0-12 8-12t8 12v16z" opacity=".9"/></g>
      ${layer({'run': -420, 'depth': 1})}<path fill="#08222b" d="M0 820q200-70 420-20t420 10 420-20 340 30v110H0z"/>${palm(560, 860, 0.9, '#08222b')}${palm(1090, 880, 1.1, '#08222b')}${palm(240, 860, 1.2, '#08222b')}`,
  },
  signal: {
    defs: `${sky('#07131f', '#0d3b4c', '#2f8f83')}<linearGradient id="beam" x2="0" y2="1"><stop stop-color="#ffe45c" stop-opacity="0"/><stop offset="1" stop-color="#ffe45c"/></linearGradient>`,
    body: `${stars(110, '#dffbf2', 560)}
      ${layer({'ripple': [800, 190, 0.35, 1.7, 4], 'depth': 0.2})}<g fill="none" stroke="#ffe45c" stroke-width="5">${each(5, (i) => `<ellipse cx="800" cy="${210 - i * 6}" rx="${70 + i * 78}" ry="${18 + i * 20}" opacity="${0.9 - i * 0.16}"/>`)}</g>
      ${layer({'fade': [0.55, 1, 1.7], 'depth': 0.3})}<path fill="url(#beam)" d="M770 0h60l34 420H736z"/>
      ${layer({'depth': 0.35})}<path fill="#17676a" d="M0 640q300-90 560-30t520-20 520 30v280H0z"/>
      <path fill="#b9502f" d="M560 700q-10-140 24-236 14-44 70-50l70-8 150-2 72 14q50 10 62 62 26 110 20 220z"/>
      <path fill="#8d3524" d="M820 404l126 14q50 10 62 62 26 110 20 220H870q30-160-50-296z"/>
      <path fill="#e07a45" d="M600 470q20-40 70-44l60-6q-70 40-80 280h-76q-10-130 26-230z"/>
      <path fill="#2f8f5b" d="M612 424q40-34 92-22 90-22 176-2 60-6 96 26l-60 6-150-10-90 10z"/>
      <path fill="#ffe45c" d="M764 700V590q0-36 36-36t36 36v110z"/><g fill="#6e2a1d"><path d="M700 700v-60q40-24 46 0v60zM854 700v-60q6-24 46 0v60z"/></g>
      ${layer({'depth': 0.7})}<path fill="#0b3f42" d="M0 720q260-60 520-20 280 30 560-6 260-30 520 26v180H0z"/>
      ${each(22, (i) => `<circle cx="${i * 78}" cy="${770 + scatter(i, 5, 40)}" r="${50 + scatter(i, 6, 30)}" fill="#082c31"/>`)}
      ${layer({'depth': 1, 'bob': [0, 3, 3.4]})}<g fill="#05191e"><path d="M776 900v-74q0-24 24-24t24 24v74z"/><circle cx="800" cy="780" r="22"/><path d="M781 776q-14 34-4 46l8-2zM819 776q14 34 4 46l-8-2z"/><path d="M832 850h54v44h-54z"/></g><path stroke="#05191e" stroke-width="5" d="m878 850 34-96"/><circle cx="912" cy="752" r="7" fill="#ffe45c"/>`,
  },
  elephant: {
    defs: sky('#ffd23f', '#ffb238'),
    body: `${layer({'run': -16, 'depth': 0.1})}<g fill="#fff" opacity=".55"><path d="M120 190q30-60 90-30 50-50 100 10 70-10 60 40H110z"/><path d="M1190 130q30-60 90-30 50-50 100 10 70-10 60 40h-260z"/></g>
      ${layer({'depth': 0.4})}<path fill="#e85d3f" d="M0 640h420v260H0zM1180 580h420v320h-420z"/><path fill="#f2784f" d="M0 610h440v36H0zM1160 552h440v34h-440z"/>
      <g fill="#ffd9a0">${each(3, (i) => `<path d="M${50 + i * 130} 700h70v100h-70zM${1240 + i * 130} 650h70v100h-70z"/>`)}</g>
      <path fill="#1c8c86" d="M520 380h560v520H520z"/><path fill="#14716d" d="M520 380h560v24H520zM520 640h560v22H520z"/>
      <path fill="#fff3d6" d="M560 440h480v176H560z"/>
      ${layer({'depth': 0.5, 'bob': [5, 9, 2.6], 'sway': [1.6, 800, 616, 5.2]})}<g fill="#7d8fa3"><path d="M600 616v-90q0-120 130-126h130q120 0 130 110v106z"/><circle cx="800" cy="430" r="118"/><path d="M700 380q-120-60-150 40t70 150q70 10 96-70zM900 380q120-60 150 40t-70 150q-70 10-96-70z"/></g>
      <g fill="#f29a9a"><path d="M680 410q-76-34-98 30t48 98q46 4 62-52zM920 410q76-34 98 30t-48 98q-46 4-62-52z"/></g>
      ${layer({'depth': 0.5, 'bob': [5, 9, 2.6], 'sway': [5, 800, 440, 2.6]})}<path fill="#8fa1b5" d="M764 440h72q4 120-6 230-4 60 44 60 26 0 26-26h26q0 60-56 60-84 0-86-90z"/><g stroke="#6c7e92" stroke-width="5">${each(6, (i) => `<path d="M${768 + i} ${500 + i * 28}h62"/>`)}</g>
      ${layer({'depth': 0.5, 'bob': [5, 9, 2.6], 'sway': [1.6, 800, 616, 5.2]})}<circle cx="752" cy="430" r="10" fill="#13212e"/><circle cx="848" cy="430" r="10" fill="#13212e"/><path fill="#fff" d="M746 478q-20 50 12 74l10-66zM854 478q20 50-12 74l-10-66z"/>
      <path fill="#d7392c" d="M738 330q62-46 124 0l-62-78z"/><circle cx="800" cy="248" r="13" fill="#ffd23f"/>
      ${layer({'depth': 0.5})}<path fill="#0f5a57" d="M540 616h520v14H540z"/>${each(17, (i) => `<path fill="#0f5a57" d="M${546 + i * 31} 590h7v30h-7z"/>`)}
      <path fill="#fff3d6" d="M560 716h110v184H560zM930 716h110v110H930z"/><path fill="#e85d3f" d="M574 730h82v170h-82z"/>
      ${layer({'depth': 0.8, 'bob': [0, 16, 0.55]})}<g><circle cx="800" cy="800" r="26" fill="#8a4b2d"/><path fill="#fff" d="M762 900v-46q0-30 38-30t38 30v46z"/><path fill="#13212e" d="M776 790q24-34 48 0l-6-18q-18-14-36 0z"/><path stroke="#fff" stroke-width="16" stroke-linecap="round" d="m768 846-34-44M832 846l34-44"/><path stroke="#13212e" stroke-width="4" d="M784 798h12M804 798h12"/></g>`,
  },
  mask: {
    defs: `${sky('#2a0a12', '#7a1420', '#d8371f')}<radialGradient id="glow"><stop stop-color="#ffb52e" stop-opacity=".85"/><stop offset="1" stop-color="#ffb52e" stop-opacity="0"/></radialGradient>`,
    body: `<circle cx="800" cy="450" r="560" fill="url(#glow)"/>
      ${layer({'depth': 0.25, 'fade': [0.35, 1, 3]})}${each(17, (i) => `<g transform="translate(${(i < 9 ? 60 : 1130) + (i % 3) * 170} ${130 + Math.floor((i % 9) / 3) * 270})" opacity=".55"><path fill="#4a0e18" d="M-60-40q60-60 120 0 10 90-60 130-70-40-60-130z"/><circle cx="-24" cy="6" r="13" fill="#d8371f"/><circle cx="24" cy="6" r="13" fill="#d8371f"/></g>`)}
      ${layer({'depth': 0.6, 'sway': [5, 800, 470, 3.6]})}<g fill="#1a7a5c">${[-64, -40, -16, 16, 40, 64].map((a) => `<path transform="rotate(${a} 800 470)" d="M776 260q-40-110 24-210 64 100 24 210z"/>`).join('')}</g>
      <g fill="#ffd23f">${[-64, -40, -16, 16, 40, 64].map((a) => `<circle transform="rotate(${a} 800 470)" cx="800" cy="130" r="17"/>`).join('')}</g>
      ${layer({'depth': 0.8, 'sway': [2.4, 800, 700, 3.6]})}<path fill="#f4a61d" d="M560 400q-60-20-70 50t60 100zM1040 400q60-20 70 50t-60 100z"/>
      <path fill="#e2452c" d="M560 380q30-150 240-150t240 150q30 210-60 330-80 100-180 100t-180-100q-90-120-60-330z"/>
      <path fill="#b52a1f" d="M800 230q210 0 240 150 30 210-60 330-80 100-180 100z" opacity=".45"/>
      <path fill="#1c0d12" d="M590 380q90-80 180 10-90-30-180-10zM1010 380q-90-80-180 10 90-30 180-10z"/>
      <circle cx="684" cy="450" r="66" fill="#fff6df"/><circle cx="916" cy="450" r="66" fill="#fff6df"/>${layer({'depth': 0.8, 'sway': [2.4, 800, 700, 3.6], 'bob': [17, 4, 2.3]})}<circle cx="684" cy="450" r="40" fill="#f4a61d"/><circle cx="916" cy="450" r="40" fill="#f4a61d"/><circle cx="694" cy="454" r="20" fill="#1c0d12"/><circle cx="906" cy="454" r="20" fill="#1c0d12"/>
      ${layer({'depth': 0.8, 'sway': [2.4, 800, 700, 3.6]})}<path fill="#ffd23f" d="M768 470h64l26 90q-58 34-116 0z"/><circle cx="776" cy="556" r="10" fill="#1c0d12"/><circle cx="824" cy="556" r="10" fill="#1c0d12"/>
      <path fill="#1c0d12" d="M630 610q170 60 340 0-10 150-170 150t-170-150z"/><path fill="#fff6df" d="M660 622q140 34 280 0l-8 40q-132 24-264 0z"/><path fill="#fff6df" d="M664 640l26 86 26-76zM936 640l-26 86-26-76z"/>${layer({'depth': 0.8, 'sway': [2.4, 800, 700, 3.6], 'bob': [0, 12, 0.9]})}<path fill="#ff6b4a" d="M770 700q30-16 60 0l-6 96q-24 20-48 0z"/>
      <circle cx="800" cy="318" r="24" fill="#ffd23f"/><circle cx="800" cy="318" r="11" fill="#1a7a5c"/>`,
  },
  kite: {
    defs: sky('#38b6e8', '#8edcf0', '#fff0c2'),
    body: `${layer({'run': -20, 'depth': 0.1})}<g fill="#fff" opacity=".85"><path d="M110 330q30-70 100-36 60-60 120 10 80-10 70 50H100z"/><path d="M1180 420q30-60 90-30 50-50 100 10 70-10 60 40h-260z"/></g>
      ${layer({'sway': [9, 780, 730, 4.6], 'depth': 0.4})}<path fill="none" stroke="#17324a" stroke-width="4" d="M800 420q-60 180-20 310"/>
      <g transform="rotate(-10 800 270)"><path fill="#ef3e36" d="M800 60v210H610z"/><path fill="#ffd23f" d="M800 60v210h190z"/><path fill="#12807a" d="M610 270h190v210z"/><path fill="#ff8a3d" d="M990 270H800v210z"/><circle cx="752" cy="222" r="22" fill="#fff"/><circle cx="848" cy="222" r="22" fill="#fff"/><circle cx="756" cy="226" r="10" fill="#17324a"/><circle cx="844" cy="226" r="10" fill="#17324a"/><path fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" d="M746 306q54 50 108 0"/></g>
      ${each(6, (i) => `<path fill="${['#ef3e36', '#ffd23f', '#12807a'][i % 3]}" transform="translate(${836 + Math.sin(i) * 34} ${490 + i * 32}) rotate(${i * 30})" d="m0 0-26-12v24zM0 0l26-12v24z"/>`)}
      ${layer({'bob': [30, 24, 3.7], 'depth': 0.25})}<g transform="translate(330 200) rotate(16)"><path fill="#7ed957" d="M0-80 60 0 0 90-60 0z"/><path fill="#17324a" d="M0-80V90L-60 0z" opacity=".25"/></g><g transform="translate(1280 230) rotate(-14)"><path fill="#ff8a3d" d="M0-70 54 0 0 80-54 0z"/><path fill="#17324a" d="M0-70V80L-54 0z" opacity=".25"/></g>
      ${layer({'depth': 0.4})}<path fill="#0e86a8" d="M0 640h1600v120H0z"/>${layer({'run': -34, 'depth': 0.4})}<g fill="#fff" opacity=".6">${each(16, (i) => `<path d="M${scatter(i, 7, 1560)} ${656 + scatter(i, 8, 80)}h${40 + scatter(i, 9, 70)}v5h-${40 + scatter(i, 9, 70)}z"/>`)}</g>
      ${layer({'depth': 0.7})}<path fill="#3fae5a" d="M0 740q400-40 800-10t800-10v180H0z"/><path fill="#2f944a" d="M0 810q400-30 800 0t800-10v100H0z"/>
      ${layer({'depth': 0.8, 'bob': [0, 5, 0.8]})}<g><path fill="#ef3e36" d="M752 850v-60q0-24 26-24t26 24v60z"/><circle cx="778" cy="744" r="20" fill="#7a4327"/><path fill="#17324a" d="M758 740q20-30 40 0l-4-16q-16-12-32 0zM756 850h18v46h-18zM782 850h18v46h-18z"/><path stroke="#7a4327" stroke-width="10" stroke-linecap="round" d="m798 790-18-60"/>
      <path fill="#ffd23f" d="M832 858v-54q0-22 24-22t24 22v54z"/><circle cx="856" cy="762" r="19" fill="#8f5233"/><path fill="#17324a" d="M837 760q-4-24 19-24t19 24l6 30h-10l-6-28h-18zM836 858h16v38h-16zM860 858h16v38h-16z"/><path stroke="#8f5233" stroke-width="9" stroke-linecap="round" d="m838 806-12-70"/></g>`,
  },
  cricket: {
    defs: `${sky('#081a2b', '#12405a', '#1f6a6a')}<linearGradient id="flood" x2="0" y2="1"><stop stop-color="#fdf6c9" stop-opacity=".75"/><stop offset="1" stop-color="#fdf6c9" stop-opacity="0"/></linearGradient>`,
    body: `${stars(50, '#dfeeff', 300)}
      ${layer({'depth': 0.3})}<path fill="#0c3340" d="M0 520q200-60 420-20t420-20 400 20 360-10v400H0z"/>${palm(110, 580, 1.1, '#0a2935')}${palm(1450, 590, 1.2, '#0a2935')}${palm(1330, 570, 0.8, '#0a2935')}
      ${layer({'depth': 0.4, 'blink': [5.5, 0.35]})}<path fill="url(#flood)" d="M330 190h120l520 640H200zM1150 190h120l130 640H630z"/>
      ${layer({'depth': 0.4})}<g fill="#b8c7cf"><path d="M382 200h16v400h-16zM1202 200h16v400h-16z"/><path fill="#22323c" d="M310 130h160v80H310zM1130 130h160v80h-160z"/>${each(8, (i) => `<circle cx="${334 + (i % 4) * 38}" cy="${152 + Math.floor(i / 4) * 36}" r="14" fill="#fffbe0"/><circle cx="${1154 + (i % 4) * 38}" cy="${152 + Math.floor(i / 4) * 36}" r="14" fill="${i === 6 || i === 3 ? '#5a6b74' : '#fffbe0'}"/>`)}</g>
      ${layer({'depth': 0.6})}<path fill="#2f9e55" d="M0 600q800-60 1600 0v300H0z"/><path fill="#268648" d="M0 700q800-60 1600 0v60q-800-60-1600 0z"/><path fill="#d9b06c" d="M690 610h220l190 290H500z"/><path stroke="#fff" stroke-width="7" d="M590 780h420"/>
      <g fill="#f7e3b0"><path d="M880 560h15v220h-15zM918 560h15v220h-15zM956 560h15v220h-15z"/></g>
      ${layer({'depth': 0.65, 'bob': [6, 26, 1.7]})}<g transform="rotate(-22 910 530)" fill="#f7e3b0"><path d="M880 520h50v11h-50z"/></g><g transform="rotate(28 990 510)" fill="#f7e3b0"><path d="M966 500h50v11h-50z"/></g>
      ${layer({'depth': 0.75, 'sway': [3.4, 730, 850, 1.7]})}<g><path fill="#f4f7f8" d="M664 560q0-60 60-60t60 60l8 120H656z"/><path fill="#e2452c" d="M656 590h132v26H656z"/><path fill="#f4f7f8" d="m660 670 60 4-16 190h-50zM728 674l58-4 26 190h-52z"/><path fill="#d8e2e6" d="M648 740h58v110h-54zM752 740h56l12 110h-62z"/><circle cx="726" cy="450" r="44" fill="#7a4327"/><path fill="#143b6b" d="M680 448q0-52 48-52t46 52h22v12H680z"/><path stroke="#f4f7f8" stroke-width="34" stroke-linecap="round" fill="none" d="m690 550-54 60 40 44M770 546l-60 90"/><circle cx="690" cy="654" r="21" fill="#e2452c"/><path fill="#e0a95b" d="m672 640 26-10-70-214q-24-16-46 8z"/></g>
      ${layer({'depth': 0.8, 'fly': [380, 330, -620, -420, 1.7]})}<circle cx="560" cy="330" r="21" fill="#e2452c"/><path fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 4" d="M548 316q14 14 24 30"/>`,
  },
  stilt: {
    defs: sky('#0d2536', '#1b6476', '#f0a35a'),
    body: `${layer({'depth': 0.12})}<circle cx="960" cy="420" r="120" fill="#ffd9a0"/>
      ${layer({'run': -30, 'depth': 0.2})}<path fill="#0f3e50" opacity=".75" d="M0 260q200-90 420-30t360-50 380 40 440 40V0H0z"/>${layer({'run': -55, 'depth': 0.25})}<path fill="#0a2433" d="M0 160q240-70 460-20t420-40 340 40 380 20V0H0z"/>
      ${layer({'flash': [4.3, 0.3], 'depth': 0.2})}<path stroke="#fff3c9" stroke-width="7" fill="none" stroke-linejoin="round" d="m1240 170-50 110 44 6-66 130M330 150l38 84-34 8 52 98"/>
      ${layer({'depth': 0.35})}<path fill="#14586a" d="M0 560h1600v340H0z"/><path fill="#f0a35a" opacity=".7" d="M880 566h160l-20 14H900zM850 600h210l-14 14H866zM890 640h150l-10 12H900z"/>
      ${layer({'run': -40, 'depth': 0.5})}<path fill="#0f4555" d="M0 660q100-50 200 0t200 0 200 0 200 0 200 0 200 0 200 0 200 0v240H0z"/><path fill="none" stroke="#dff3ee" stroke-width="7" opacity=".7" d="M0 660q100-50 200 0t200 0 200 0 200 0 200 0 200 0 200 0 200 0"/>
      ${layer({'depth': 0.55})}${[[300, 700, 0.62], [1300, 690, 0.6]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#081b27"><path d="M-8-470h16V60H-8z"/><path d="M-70-210H60v14H-70z"/></g>`).join('')}
      ${layer({'depth': 0.7, 'sway': [2.2, 800, 860, 4]})}<g transform="translate(800 800)"><path fill="#081b27" d="M-10-590h20V60h-20z"/><path fill="#081b27" d="M-90-260H90v18H-90z"/>
        <path fill="#7a4327" d="M-34-330q-30-90 24-124h30q34 40 10 124z"/><path fill="#e2452c" d="M-54-330q50-26 96 0l34 66-40 12-34-32-46 34-34-16z"/><path stroke="#7a4327" stroke-width="20" stroke-linecap="round" fill="none" d="m-40-262-14 90M44-262l10 84M-18-430l64 40 60-14"/>
        <circle cx="4" cy="-486" r="30" fill="#7a4327"/><path fill="#f7e3b0" d="M-54-496q58-60 116 0z"/><path stroke="#081b27" stroke-width="6" fill="none" d="m84-376 180-130"/><path stroke="#dff3ee" stroke-width="2.5" d="M264-506v420"/></g>
      ${layer({'depth': 0.6, 'bob': [0, 12, 2.2], 'fade': [0.45, 1, 1.6]})}<g transform="translate(1062 706)"><path fill="#7ff0d0" opacity=".25" d="M-150 14Q0-90 150 14z"/><path fill="#7ff0d0" d="M-64 0Q0-54 64 0z"/><path fill="#dffff5" d="M-24-10q24-22 48 0z"/></g>
      ${layer({'run': 70, 'depth': 1})}<path fill="#0a3140" d="M0 780q100-44 200 0t200 0 200 0 200 0 200 0 200 0 200 0 200 0v120H0z"/><path fill="none" stroke="#dff3ee" stroke-width="7" opacity=".55" d="M0 780q100-44 200 0t200 0 200 0 200 0 200 0 200 0 200 0 200 0"/>`,
  },
  radio: {
    defs: sky('#0f4c5c', '#14606b'),
    body: `
      <path fill="#0b3a47" d="M280 470q160-90 330-30t300-30 410 40v140H280z"/>${layer({'depth': 0.25, 'sway': [2.5, 800, 1400, 2.4]})}${palm(420, 560, 1.1, '#08303b')}${palm(1180, 570, 1.25, '#08303b')}
      ${layer({'depth': 0.2, 'fade': [0.6, 1, 2.6]})}<g fill="#ffd166">${each(9, (i) => `<path d="M${560 + i * 56} ${470 + scatter(i, 11, 40)}h16v20h-16z"/>`)}</g>
      ${layer({'fall': 880, 'depth': 0.35})}<g stroke="#bfeaf0" stroke-width="4" stroke-linecap="round" opacity=".7">${each(90, (i) => { const x = 300 + scatter(i, 12, 990); const y = scatter(i, 13, 850); return `<path d="m${x} ${y}-14 48"/>`; })}</g>
      ${layer({'depth': 0.5})}<path fill="#ef8f6b" fill-rule="evenodd" d="M-60-60h1720v1020H-60zM280 90v500h1040V90z"/><path fill="#fff1d8" fill-rule="evenodd" d="M250 60h1100v560H250zM280 90v500h1040V90z"/><path fill="#fff1d8" d="M789 90h22v500h-22zM280 330h1040v20H280z"/><path fill="#d56a49" d="M220 610h1160v34H220z"/>
      <path fill="#8a3b2a" d="M0 760h1600v140H0z"/><path fill="#a64a34" d="M0 744h1600v26H0z"/>
      ${layer({'ripple': [800, 560, 0.8, 1.5, 1.5], 'depth': 0.7})}<g fill="none" stroke="#ffd166" stroke-width="10" stroke-linecap="round">${each(3, (i) => `<path d="M${600 - i * 42} ${420 - i * 34}q-${44 + i * 16} ${80 + i * 34} 0 ${160 + i * 68}M${1000 + i * 42} ${420 - i * 34}q${44 + i * 16} ${80 + i * 34} 0 ${160 + i * 68}" opacity="${1 - i * 0.28}"/>`)}</g>
      ${layer({'beat': [0.018, 800, 746, 0.75], 'depth': 0.8})}<path stroke="#26343c" stroke-width="8" d="m960 420 70-210"/><circle cx="1031" cy="206" r="11" fill="#e2452c"/>
      <rect x="590" y="410" width="420" height="336" rx="46" fill="#0f7a73"/><rect x="590" y="410" width="420" height="50" rx="25" fill="#17968d"/><rect x="620" y="476" width="360" height="66" rx="12" fill="#fff1d8"/>
      ${each(17, (i) => `<path fill="#26343c" d="M${642 + i * 20} ${490 + (i % 4 ? 12 : 0)}h4v${i % 4 ? 22 : 34}h-4z"/>`)}
      <circle cx="712" cy="640" r="78" fill="#0a5a56"/><g fill="#17968d">${each(37, (i) => { const r = i === 0 ? 0 : i < 7 ? 22 : i < 19 ? 43 : 63; const n = i === 0 ? 1 : i < 7 ? 6 : i < 19 ? 12 : 18; const a = (i / n) * Math.PI * 2; return `<circle cx="${(712 + Math.cos(a) * r).toFixed(1)}" cy="${(640 + Math.sin(a) * r).toFixed(1)}" r="7"/>`; })}</g>
      <circle cx="858" cy="620" r="34" fill="#ffd166"/><path stroke="#8a5a14" stroke-width="7" d="m858 620 16-26"/><circle cx="944" cy="620" r="34" fill="#ffd166"/><path stroke="#8a5a14" stroke-width="7" d="m944 620-22-20"/>${each(4, (i) => `<rect x="${824 + i * 40}" y="682" width="32" height="24" rx="5" fill="${i === 1 ? '#e2452c' : '#fff1d8'}"/>`)}
      ${layer({'bob': [70, 0, 6], 'depth': 0.8})}<path fill="#e2452c" d="M846 478h7v62h-7z"/>${layer({'depth': 0.8})}<g transform="translate(1100 670)"><path fill="#fff" d="M0 0h84v52q0 26-42 26T0 52z"/><path fill="none" stroke="#fff" stroke-width="10" d="M82 12q34 0 24 26-8 18-30 16"/><path fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7" d="M26-16q-12-20 0-36t0-34M56-16q-12-20 0-36t0-34"/></g>
      <g transform="translate(420 640)"><path fill="#26343c" d="M-70 104V70q0-36 40-36h60q40 0 40 36v34z"/><path fill="#26343c" d="M-90 8q90-46 180 0v26H50V22h-100v12h-40z"/><circle cy="70" r="22" fill="#fff1d8"/></g>`,
  },
};

const svg = (viewBox, width, height, defs, content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}"><defs>${defs}</defs>${content}</svg>`;

for (const [name, { defs, body }] of Object.entries(scenes)) {
  const still = ground + body.replace(/<!--.*?-->/g, '');
  writeFileSync(join(out, `${name}.svg`), svg('0 0 1600 900', 1600, 900, defs, still));
  writeFileSync(join(out, `${name}-poster.svg`), svg('500 0 600 900', 600, 900, defs, still));

  // The moving version: a list of layers, back to front. Odd pieces of the split are the motions.
  const pieces = `${ground}${body}`.split(/<!--(.*?)-->/);
  const layers = [{ svg: pieces[0] }];
  for (let i = 1; i < pieces.length; i += 2) layers.push({ ...JSON.parse(pieces[i]), svg: pieces[i + 1] });
  writeFileSync(join(out, `${name}.json`), JSON.stringify(layers.map((item) => ({ ...item, svg: svg('0 0 1600 900', 1600, 900, defs, item.svg) }))));
}
