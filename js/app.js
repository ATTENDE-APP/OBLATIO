// 獻禮 OBLATIO — 彌撒・聖事禮典・祝福禮典 (companion to 常頌 SEMPER, which keeps the Liturgy of the Hours)
import { loadCalendar, dayInfo, setCalendar, calendarList, currentCalendar } from './liturgy.js';
import { fromIso, iso, WD } from './calendar.js';
import { loadBlessings, findRite as blessFindRite, findChapter as blessFindChapter, renderIndex as blessIndex, renderIndexResults as blessIndexResults, renderChapter as blessChapter, renderRite as blessRite, chapterTarget as blessTarget, bindBlessings, setStore as blessStore } from './blessings.js';
import { loadRites, renderRites, bindRites, setStore as ritesStore } from './rites.js';
import { loadMissal, missalLoaded, massesFor, defaults as massDefaults, renderMass as massHtml, optionsPanel } from './missal.js';

const APP_VERSION = 'v56';   // keep in step with VERSION in sw.js
const $ = (s) => document.querySelector(s);
const store = { get(k, d) { try { const v = localStorage.getItem('oblatio.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('oblatio.' + k, JSON.stringify(v)); } catch {} } };

const hkToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Hong_Kong' }).format(new Date());
// book tabs: line icons drawn in currentColor (彌撒 chalice with host, his SVG in build/icons/chalice-host.svg · 聖事禮典 priest with stole, his SVG in build/icons/priest-stole.svg · 祝福禮典 blessing hand, his SVG in build/icons/blessing-hand.svg; wide, so drawn in a 30×24 box)
const ICON = {
  m: '<path transform="scale(0.051262) translate(-21.4 -21.4)" fill="currentColor" stroke="none" fill-rule="evenodd" d="M364 94 L364 100 L367 103 L368 103 L369 104 L411 104 L412 103 L413 103 L416 100 L416 94 L415 93 L415 92 L412 90 L368 90 L367 91 L366 91 Z M95 94 L95 100 L98 103 L99 103 L100 104 L142 104 L143 103 L144 103 L147 100 L147 94 L146 93 L146 92 L143 90 L99 90 L98 91 L97 91 Z M390 42 L387 39 L385 39 L384 38 L383 38 L382 39 L380 39 L379 40 L378 40 L377 41 L376 41 L375 42 L374 42 L373 43 L372 43 L371 44 L370 44 L369 45 L368 45 L367 46 L366 46 L365 47 L364 47 L363 48 L362 48 L361 49 L360 49 L359 50 L358 50 L357 51 L354 52 L352 54 L352 55 L351 56 L351 61 L352 62 L352 63 L353 64 L354 64 L355 65 L357 65 L358 66 L359 65 L361 65 L362 64 L363 64 L364 63 L365 63 L366 62 L367 62 L368 61 L369 61 L370 60 L371 60 L372 59 L373 59 L374 58 L375 58 L376 57 L377 57 L378 56 L379 56 L380 55 L381 55 L382 54 L383 54 L384 53 L387 52 L390 49 L390 48 L391 47 L391 45 L390 44 Z M121 42 L121 44 L120 45 L120 47 L121 48 L121 49 L124 52 L125 52 L126 53 L127 53 L128 54 L129 54 L130 55 L131 55 L132 56 L133 56 L134 57 L135 57 L136 58 L137 58 L138 59 L139 59 L140 60 L141 60 L142 61 L143 61 L144 62 L145 62 L150 65 L152 65 L153 66 L154 65 L156 65 L159 63 L159 62 L160 61 L160 56 L159 55 L159 54 L157 52 L156 52 L155 51 L154 51 L153 50 L152 50 L151 49 L150 49 L149 48 L148 48 L147 47 L146 47 L145 46 L144 46 L143 45 L142 45 L141 44 L140 44 L139 43 L138 43 L137 42 L136 42 L131 39 L129 39 L128 38 L127 38 L126 39 L124 39 Z M238 27 L237 28 L234 28 L233 29 L231 29 L230 30 L228 30 L227 31 L225 31 L222 33 L220 33 L219 34 L216 35 L214 37 L211 38 L209 40 L208 40 L206 42 L205 42 L201 46 L200 46 L192 54 L192 55 L188 59 L188 60 L186 62 L186 63 L182 68 L182 69 L181 70 L181 71 L178 76 L178 78 L176 81 L176 83 L175 84 L175 87 L174 88 L174 91 L173 92 L173 96 L172 97 L172 121 L173 122 L173 127 L172 128 L151 128 L150 129 L149 129 L147 131 L147 132 L146 133 L146 210 L147 211 L147 217 L148 218 L148 222 L149 223 L149 227 L150 228 L150 230 L151 231 L151 233 L152 234 L152 236 L153 237 L153 239 L155 242 L155 244 L156 245 L156 246 L157 247 L157 248 L158 249 L159 252 L161 254 L162 257 L164 259 L164 260 L166 262 L166 263 L169 266 L169 267 L175 273 L175 274 L181 280 L182 280 L187 285 L188 285 L191 288 L192 288 L194 290 L195 290 L200 294 L201 294 L202 295 L203 295 L204 296 L205 296 L206 297 L207 297 L212 300 L214 300 L217 302 L219 302 L220 303 L222 303 L223 304 L225 304 L226 305 L228 305 L229 306 L229 332 L228 333 L212 333 L211 334 L209 334 L208 335 L207 335 L204 338 L203 338 L202 339 L202 340 L200 342 L200 343 L198 346 L198 348 L197 349 L197 356 L198 357 L198 360 L199 361 L200 364 L205 369 L206 369 L208 371 L210 371 L211 372 L214 372 L215 373 L228 373 L229 374 L229 395 L228 396 L228 400 L227 401 L227 403 L225 406 L225 408 L223 410 L222 413 L219 416 L219 417 L213 423 L212 423 L207 427 L206 427 L201 430 L199 430 L198 431 L197 431 L196 432 L193 433 L191 435 L190 435 L184 441 L184 442 L182 444 L182 445 L181 446 L181 448 L179 451 L179 454 L178 455 L178 481 L182 485 L329 485 L333 481 L333 455 L332 454 L332 451 L330 448 L330 446 L329 445 L329 444 L327 442 L327 441 L321 435 L320 435 L318 433 L317 433 L312 430 L310 430 L309 429 L308 429 L307 428 L304 427 L302 425 L301 425 L298 422 L297 422 L292 417 L292 416 L289 413 L288 410 L286 408 L286 406 L285 405 L285 404 L284 403 L284 401 L283 400 L283 396 L282 395 L282 374 L283 373 L296 373 L297 372 L300 372 L301 371 L303 371 L305 369 L306 369 L310 365 L310 364 L312 362 L312 361 L313 360 L313 357 L314 356 L314 349 L313 348 L313 346 L312 345 L311 342 L309 340 L309 339 L308 338 L307 338 L304 335 L303 335 L302 334 L300 334 L299 333 L283 333 L282 332 L282 306 L283 305 L285 305 L286 304 L288 304 L289 303 L291 303 L292 302 L294 302 L295 301 L297 301 L298 300 L299 300 L300 299 L301 299 L302 298 L303 298 L304 297 L305 297 L306 296 L307 296 L308 295 L311 294 L313 292 L314 292 L316 290 L317 290 L319 288 L320 288 L323 285 L324 285 L329 280 L330 280 L342 267 L342 266 L345 263 L345 262 L349 257 L350 254 L352 252 L352 251 L355 246 L355 244 L358 239 L358 237 L359 236 L359 234 L360 233 L360 231 L361 230 L361 227 L362 226 L362 223 L363 222 L363 218 L364 217 L364 211 L365 210 L365 133 L364 132 L364 131 L362 129 L361 129 L360 128 L339 128 L338 127 L338 122 L339 121 L339 97 L338 96 L338 92 L337 91 L337 88 L336 87 L336 84 L334 81 L334 79 L333 78 L333 76 L332 75 L332 74 L331 73 L330 70 L328 68 L327 65 L325 63 L325 62 L323 60 L323 59 L319 55 L319 54 L311 46 L310 46 L306 42 L305 42 L303 40 L302 40 L297 36 L296 36 L291 33 L289 33 L286 31 L284 31 L283 30 L281 30 L280 29 L278 29 L277 28 L274 28 L273 27 L268 27 L267 26 L244 26 L243 27 Z M192 459 L193 458 L193 455 L194 454 L195 451 L199 447 L312 447 L316 451 L316 452 L318 455 L318 458 L319 459 L319 470 L318 471 L193 471 L192 470 Z M244 373 L267 373 L268 374 L268 399 L269 400 L269 403 L270 404 L270 407 L272 410 L272 412 L273 413 L273 414 L274 415 L275 418 L277 420 L277 421 L279 423 L279 424 L286 431 L286 432 L285 433 L226 433 L225 432 L225 431 L232 424 L232 423 L236 418 L236 417 L239 412 L239 410 L241 407 L241 404 L242 403 L242 400 L243 399 L243 374 Z M212 350 L214 348 L215 348 L216 347 L295 347 L296 348 L297 348 L299 350 L299 355 L296 358 L215 358 L212 355 Z M245 308 L248 308 L249 309 L262 309 L263 308 L266 308 L268 310 L268 331 L266 333 L245 333 L243 331 L243 310 Z M160 182 L161 181 L350 181 L351 182 L351 205 L350 206 L350 214 L349 215 L349 219 L348 220 L348 223 L347 224 L347 227 L346 228 L346 230 L345 231 L345 232 L344 233 L344 235 L343 236 L343 237 L342 238 L342 239 L341 240 L341 241 L340 242 L340 243 L339 244 L338 247 L336 249 L335 252 L332 255 L332 256 L329 259 L329 260 L317 272 L316 272 L312 276 L311 276 L309 278 L308 278 L303 282 L302 282 L301 283 L300 283 L299 284 L298 284 L293 287 L291 287 L288 289 L286 289 L285 290 L283 290 L282 291 L279 291 L278 292 L275 292 L274 293 L269 293 L268 294 L243 294 L242 293 L237 293 L236 292 L233 292 L232 291 L229 291 L228 290 L226 290 L225 289 L223 289 L220 287 L218 287 L217 286 L216 286 L215 285 L214 285 L213 284 L212 284 L211 283 L208 282 L206 280 L205 280 L203 278 L202 278 L200 276 L199 276 L195 272 L194 272 L182 260 L182 259 L176 252 L176 251 L174 249 L174 248 L173 247 L173 246 L172 245 L172 244 L171 243 L171 242 L170 241 L170 240 L167 235 L167 233 L166 232 L166 231 L165 230 L165 228 L164 227 L164 224 L163 223 L163 220 L162 219 L162 215 L161 214 L161 206 L160 205 Z M330 192 L329 193 L328 193 L326 195 L326 196 L325 197 L325 201 L326 202 L326 203 L329 206 L335 206 L336 205 L337 205 L339 202 L339 196 L336 193 L335 193 L334 192 Z M305 192 L304 193 L303 193 L300 196 L300 202 L301 203 L301 204 L304 206 L310 206 L313 203 L313 202 L314 201 L314 197 L313 196 L313 195 L311 193 L310 193 L309 192 Z M279 192 L278 193 L277 193 L275 195 L275 196 L274 197 L274 202 L278 206 L284 206 L285 205 L286 205 L288 202 L288 196 L285 193 L284 193 L283 192 Z M253 192 L250 194 L250 195 L248 198 L248 200 L249 201 L249 203 L251 205 L252 205 L253 206 L258 206 L259 205 L260 205 L262 203 L262 201 L263 200 L263 198 L260 193 L259 193 L258 192 Z M228 192 L227 193 L226 193 L223 196 L223 202 L224 203 L224 204 L227 206 L233 206 L237 202 L237 197 L236 196 L236 195 L234 193 L233 193 L232 192 Z M202 192 L201 193 L200 193 L198 195 L198 196 L197 197 L197 201 L198 202 L198 203 L201 206 L207 206 L208 205 L209 205 L211 202 L211 196 L208 193 L207 193 L206 192 Z M177 192 L176 193 L175 193 L172 196 L172 202 L173 203 L173 204 L176 206 L182 206 L185 203 L185 202 L186 201 L186 197 L185 196 L185 195 L183 193 L182 193 L181 192 Z M160 144 L162 142 L349 142 L351 144 L351 165 L350 166 L161 166 L160 165 Z M188 91 L189 90 L189 88 L190 87 L190 85 L191 84 L191 83 L192 82 L192 81 L193 80 L193 79 L194 78 L194 77 L195 76 L196 73 L198 71 L198 70 L201 67 L201 66 L212 55 L213 55 L216 52 L217 52 L219 50 L220 50 L221 49 L222 49 L223 48 L224 48 L225 47 L226 47 L231 44 L233 44 L234 43 L236 43 L237 42 L241 42 L242 41 L247 41 L248 40 L263 40 L264 41 L269 41 L270 42 L274 42 L275 43 L277 43 L278 44 L280 44 L281 45 L282 45 L283 46 L284 46 L285 47 L286 47 L287 48 L288 48 L289 49 L292 50 L294 52 L295 52 L298 55 L299 55 L310 66 L310 67 L313 70 L313 71 L315 73 L315 74 L316 75 L316 76 L317 77 L317 78 L318 79 L318 80 L321 85 L321 87 L322 88 L322 90 L323 91 L323 94 L324 95 L324 100 L325 101 L325 118 L324 119 L324 124 L323 125 L323 127 L322 128 L264 128 L263 127 L263 92 L264 91 L277 91 L278 90 L279 90 L281 88 L281 87 L282 86 L282 82 L281 81 L281 80 L279 78 L278 78 L277 77 L264 77 L263 76 L263 64 L262 63 L262 61 L259 58 L252 58 L249 61 L249 63 L248 64 L248 76 L247 77 L234 77 L233 78 L232 78 L230 80 L230 81 L229 82 L229 86 L230 87 L230 88 L232 90 L233 90 L234 91 L247 91 L248 92 L248 127 L247 128 L189 128 L188 127 L188 125 L187 124 L187 119 L186 118 L186 101 L187 100 L187 95 L188 94 Z"/>',
  r: '<path transform="scale(.023077) translate(-61 -100)" fill="currentColor" stroke="none" fill-rule="evenodd" d="M430,757 L431,794 L430,795 L403,795 L402,796 L402,816 L430,816 L431,817 L432,885 L433,886 L453,886 L452,817 L453,816 L481,815 L481,797 L480,796 L481,795 L480,794 L453,795 L451,793 L450,757 Z M761,754 L762,791 L761,792 L734,792 L733,793 L734,813 L761,813 L763,815 L764,880 L765,883 L785,883 L786,882 L785,881 L785,850 L784,849 L783,814 L784,813 L811,813 L812,812 L811,792 L801,792 L800,791 L784,792 L782,790 L781,754 Z M691,133 L663,120 L637,114 L603,113 L586,115 L569,119 L542,129 L515,145 L501,156 L482,175 L469,192 L454,220 L449,235 L444,264 L444,282 L448,304 L436,315 L429,329 L425,347 L425,368 L431,393 L442,415 L450,426 L461,437 L476,447 L478,454 L477,456 L476,495 L470,500 L376,552 L316,583 L298,594 L278,610 L262,626 L246,645 L227,672 L213,696 L193,738 L181,769 L163,826 L152,870 L141,924 L128,1008 L128,1018 L127,1019 L128,1022 L145,1031 L167,1039 L167,1030 L174,977 L193,870 L209,805 L225,760 L252,705 L280,664 L296,646 L310,633 L327,620 L346,609 L347,610 L347,679 L346,680 L346,729 L345,730 L343,829 L342,830 L342,853 L341,854 L337,957 L336,958 L336,974 L335,975 L328,1090 L347,1096 L379,1103 L380,585 L383,582 L416,564 L471,537 L473,540 L480,570 L488,617 L495,675 L499,733 L500,734 L502,798 L503,799 L504,910 L505,911 L505,1123 L536,1125 L537,1126 L551,1126 L552,1127 L553,1126 L549,988 L548,987 L548,961 L547,960 L542,822 L541,821 L540,788 L539,787 L539,773 L538,772 L534,712 L529,666 L526,650 L527,644 L553,649 L572,651 L589,651 L590,652 L617,652 L618,651 L645,650 L666,647 L677,644 L680,646 L682,738 L683,739 L683,789 L684,790 L684,909 L683,910 L681,1043 L680,1044 L680,1071 L679,1072 L679,1096 L678,1097 L677,1125 L681,1126 L682,1125 L707,1124 L722,1121 L721,1120 L719,867 L718,866 L717,795 L716,794 L711,631 L710,630 L710,606 L709,605 L708,559 L707,558 L707,546 L708,545 L745,566 L780,589 L799,603 L802,608 L817,706 L828,815 L832,893 L833,894 L834,935 L835,936 L838,1102 L863,1096 L883,1088 L869,894 L858,800 L850,712 L842,651 L840,644 L841,639 L852,647 L874,669 L893,693 L915,729 L934,770 L950,820 L964,878 L984,982 L993,1043 L1012,1034 L1029,1024 L1035,1019 L1031,988 L1016,911 L1007,872 L991,814 L968,751 L950,714 L936,690 L923,671 L906,650 L880,624 L868,614 L840,594 L746,536 L698,504 L699,501 L715,480 L727,460 L750,413 L763,378 L768,357 L770,341 L770,309 L777,294 L784,268 L784,242 L777,217 L770,203 L762,192 L747,178 L728,168 L713,150 Z M500,496 L502,495 L514,509 L538,528 L557,538 L578,545 L596,548 L618,548 L630,546 L652,539 L664,533 L676,524 L678,525 L678,540 L673,545 L661,553 L648,559 L630,564 L630,609 L629,610 L614,612 L593,612 L575,610 L573,608 L573,563 L563,561 L547,555 L530,546 L512,533 L499,520 Z M711,225 L725,257 L733,284 L738,314 L738,338 L735,358 L729,378 L709,427 L696,454 L684,474 L670,492 L657,504 L636,516 L621,520 L604,521 L585,518 L564,510 L543,496 L528,481 L521,472 L507,447 L502,433 L500,422 L489,418 L481,413 L467,397 L460,382 L456,366 L456,347 L460,336 L467,329 L474,326 L479,326 L489,329 L501,339 L506,320 L514,298 L523,280 L530,271 L539,270 L567,276 L591,279 L619,279 L646,274 L668,265 L687,252 L701,238 L709,226 Z"/>',
  b: '<path transform="scale(0.022409) translate(-114.5 -69.0)" fill="currentColor" stroke="none" fill-rule="evenodd" d="M125 642 L125 665 L129 675 L136 684 L145 691 L159 697 L175 699 L192 698 L197 710 L207 722 L218 729 L232 733 L251 733 L273 728 L346 699 L372 691 L374 707 L382 723 L392 734 L408 743 L426 747 L474 749 L513 757 L547 770 L599 794 L638 805 L655 807 L688 806 L722 798 L787 775 L812 774 L820 776 L825 779 L828 829 L836 901 L838 908 L844 914 L849 916 L874 913 L935 913 L990 919 L1043 930 L1096 946 L1137 963 L1148 962 L1152 958 L1154 952 L1163 899 L1170 838 L1175 740 L1174 693 L1167 625 L1153 556 L1141 521 L1134 508 L1126 502 L1118 501 L1081 512 L1040 521 L888 540 L852 548 L818 559 L807 559 L697 522 L626 502 L560 490 L506 491 L424 508 L342 532 L276 560 L144 622 L130 633 Z M542 634 L449 635 L424 638 L408 645 L391 657 L286 699 L257 708 L237 707 L231 704 L224 695 L225 687 L238 679 L362 626 L396 615 L511 614 L520 618 Z M870 579 L873 584 L883 619 L897 705 L902 771 L902 859 L900 871 L871 870 L871 789 L866 715 L856 641 L851 616 L842 585 L845 583 Z M917 569 L965 561 L1039 553 L1071 548 L1074 551 L1083 572 L1094 611 L1103 660 L1109 712 L1111 751 L1110 813 L1105 872 L1100 901 L1020 881 L967 873 L945 872 L943 870 L945 836 L945 771 L941 708 L932 640 L921 591 L915 573 Z M1014 649 L1014 685 L1012 687 L980 687 L980 711 L1013 713 L1013 796 L1039 796 L1039 713 L1073 712 L1073 687 L1041 687 L1039 685 L1040 649 Z M845 747 L840 748 L809 742 L787 742 L750 751 L705 768 L678 774 L653 774 L617 765 L564 740 L530 728 L488 720 L432 717 L422 715 L412 709 L403 698 L403 684 L407 676 L416 667 L432 659 L451 656 L514 656 L552 659 L585 664 L608 664 L626 660 L638 651 L639 648 L628 646 L605 637 L566 616 L529 593 L517 588 L490 590 L393 591 L376 594 L213 665 L192 671 L179 671 L165 665 L159 656 L159 647 L164 640 L177 633 L311 572 L353 555 L397 543 L490 523 L529 518 L560 520 L600 529 L658 548 L799 603 L830 619 L834 623 L839 654 Z M679 326 L666 324 L659 327 L613 392 L600 413 L601 426 L607 433 L618 436 L629 432 L687 347 L686 334 Z M316 328 L310 339 L311 349 L367 432 L376 436 L382 436 L390 433 L397 423 L396 411 L342 330 L335 325 L325 324 Z M494 246 L487 249 L481 258 L481 375 L487 385 L495 389 L501 389 L510 385 L515 377 L516 260 L514 254 L508 248 L504 246 Z"/>',
};
const BOOKS = [{ id: 'm', name: '彌撒' }, { id: 'r', name: '聖事禮典' }, { id: 'b', name: '祝福禮典' }];
const S = { date: hkToday(), book: store.get('book', 'm'), choice: {} };
blessStore(store); ritesStore(store);

function parseHash() {
  const m = location.hash.match(/^#\/(\d{4}-\d\d-\d\d)?\/?([mbr])?(?:\?c=([\w@-]*))?/);
  if (m) { if (m[1]) S.date = m[1]; if (m[2]) S.book = m[2]; if (m[3] !== undefined) S.choice[S.date] = m[3]; }
}
function setHash() {
  const c = S.choice[S.date];
  // v53: the date belongs to the Mass only — 聖事禮典／祝福禮典 have no date in the URL
  history.replaceState(null, '', S.book === 'm' ? `#/${S.date}/m${c ? '?c=' + c : ''}` : `#/${S.book}`);
}

// ---------- 繁體 / 簡體 ----------
let T2S = null;
async function loadT2S() {
  if (T2S || store.get('script', 't') !== 's') return;
  try {
    const d = await (await fetch('data/t2s.json')).json();
    const ph = Object.keys(d.p).sort((a, b) => b.length - a.length);
    T2S = { re: new RegExp((ph.length ? ph.join('|') + '|' : '') + '[\\u3400-\\u9fff]', 'g'), f: (x) => d.p[x] || d.c[x] || x };
  } catch { T2S = null; }
}
function zh(root = document.body) {
  if (!root || !T2S || store.get('script', 't') !== 's') return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement && n.parentElement.closest('[data-script]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n = w.nextNode(); n; n = w.nextNode()) { const v = n.nodeValue.replace(T2S.re, T2S.f); if (v !== n.nodeValue) n.nodeValue = v; }
  if (root === document.body) document.title = document.title.replace(T2S.re, T2S.f);
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function renderCelebs(info) {
  const d = fromIso(S.date);
  const tp = info.L.temporal;
  const el = $('#celebs');
  const parts = [`<div class="day">${info.L.primary.source === 'santoral' && tp.title ? tp.title : WD[d.getUTCDay()]}・主日${info.L.cycles.sunday}年・平日${info.L.cycles.weekday}年</div>`];
  const cur = S.choice[S.date] || '';
  const labOf = (c) => (c.kind === 'commemoration' ? '紀念' : c.kind === 'optional' ? '自由紀念' : ({ solemnity: '節日', feast: '慶日', memorial: '紀念' }[c.rank] || '平日'));
  const sel = info.choices.find((c) => c.id === cur) || info.choices[0];
  const selLab = labOf(sel) !== '平日' || info.choices.length > 1 ? labOf(sel) : '';
  parts.push(`<h1 class="cel">${esc(sel.title)}${selLab ? `<span class="rank">${selLab}</span>` : ''}</h1>`);
  if (info.choices.length > 1) {
    parts.push(`<div class="opts" role="radiogroup" aria-label="今日可選"><div class="opts-lab">今日可選：</div>${info.choices.map((c) =>
      `<button class="opt" role="radio" data-c="${c.id}" aria-checked="${c.id === cur}"><span class="dot" aria-hidden="true">${c.id === cur ? '◉' : '○'}</span><span>${esc(c.title)} <small>${labOf(c)}</small></span></button>`).join('')}</div>`);
  }
  el.innerHTML = parts.join('');
  el.querySelectorAll('button.opt').forEach((b) => b.onclick = () => { S.choice[S.date] = b.dataset.c; store.set('mass.' + S.date, null); render(); });
}

function render() {
  const info = dayInfo(S.date);
  if (!info.choices.some((c) => c.id === (S.choice[S.date] || ''))) S.choice[S.date] = '';
  const [y, m, d] = S.date.split('-').map(Number);
  $('#dateLabel').textContent = `${y}年${m}月${d}日`;
  $('#datePick').value = S.date;
  $('#books').innerHTML = BOOKS.map((b) => `<button role="tab" data-b="${b.id}" aria-selected="${b.id === S.book}"><svg class="bk-ic${b.id === 'b' ? ' bk-wide' : ''}" viewBox="${b.id === 'b' ? '0 0 30 24' : '0 0 24 24'}" aria-hidden="true">${ICON[b.id]}</svg><span>${b.name}</span></button>`).join('');
  $('#books').querySelectorAll('button').forEach((b) => b.onclick = () => { S.book = b.dataset.b; store.set('book', S.book); render(); window.scrollTo(0, 0); });
  const dated = S.book === 'm';
  $('#mday').hidden = !dated;   // v53: date + celebration shown only with the Mass
  if (dated) renderCelebs(info);
  setHash();
  document.documentElement.style.setProperty('--toph', $('.top').offsetHeight + 'px');
  return renderBook(S.book, info);
}

async function renderBook(book, info) {
  const el = $('#office');
  if (book === 'b') {
    if (!S.bLoaded) { el.innerHTML = '<p class="loading">載入祝福禮典…</p>'; try { await loadBlessings(); S.bLoaded = true; } catch (e) { el.innerHTML = '<p class="empty">未能載入祝福禮典。</p>'; return; } if (S.book !== 'b') return; }
    // v8: index → chapter outline → one rite (bchap / brite in storage)
    let rite = store.get('brite', ''), chap = store.get('bchap', '');
    if (rite && !blessFindRite(rite)) { rite = ''; store.set('brite', ''); }   // saved rite no longer in the book (e.g. 短式 removed)
    if (chap && !blessFindChapter(chap)) { chap = ''; store.set('bchap', ''); }
    if (chap && !rite && blessTarget(chap)?.rite) rite = blessTarget(chap).rite;
    el.innerHTML = rite ? blessRite(rite) : chap ? blessChapter(chap) : blessIndex(S.bq || '');
    const open = (v) => {
      store.set('brite', v && v.rite ? v.rite : ''); store.set('bchap', v && v.chap ? v.chap : '');
      if (v && v.rite) store.set('brecent', v.rite);
      render(); window.scrollTo(0, 0);
    };
    bindBlessings(el, { open, rerender: () => render() });
    const q = el.querySelector('[data-b="search"]');
    if (q) {
      // Update only the results list, never the input itself: re-creating the input broke
      // Chinese input methods (composition was cut off at every keystroke).
      const upd = () => { S.bq = q.value; const res = el.querySelector('.b-results'); if (res) { res.innerHTML = blessIndexResults(S.bq); bindBlessings(res, { open, rerender: () => render() }); finish(res); } };
      q.addEventListener('input', (e) => { if (!e.isComposing) upd(); });
      q.addEventListener('compositionend', upd);
    }
    finish(el); return;
  }
  if (book === 'r') {
    if (!S.rLoaded) { el.innerHTML = '<p class="loading">載入聖事禮典…</p>'; try { await loadRites(); S.rLoaded = true; } catch (e) { el.innerHTML = '<p class="empty">未能載入聖事禮典。</p>'; return; } if (S.book !== 'r') return; }
    el.innerHTML = renderRites();
    bindRites(el, { rerender: () => render() });
    finish(el); return;
  }
  if (!missalLoaded()) { el.innerHTML = '<p class="loading">載入彌撒經文…</p>'; try { await loadMissal(); } catch (e) { el.innerHTML = '<p class="empty">未能載入彌撒經文。</p>'; return; } if (S.book !== 'm') return; }
  const list = massesFor(info, S.choice[S.date] || '');
  if (!list.list.length) { el.innerHTML = '<p class="empty">此日彌撒經文尚未收錄。</p>'; return; }
  const saved = store.get('mass.' + S.date, null);
  const all = [...list.list, ...list.more];
  const cur = (saved && all.find((m) => m.id === saved.mass)) || list.list[0];
  const def = massDefaults(info, cur, S.date);
  const st = saved && saved.mass === cur.id ? { ...def, ...saved } : { ...def, mass: cur.id };
  const save = () => store.set('mass.' + S.date, st);
  // v39: sticky bar with the steps of the Mass and 主禮模式 (altar view: larger type, no options, tap to turn the page, screen kept awake)
  const body = massHtml(info, cur, st, S.date);
  const steps = [...new Set([...body.matchAll(/data-step="([^"]+)"/g)].map((x) => x[1]))];
  const name = info.choices.find((c) => c.id === (S.choice[S.date] || ''))?.title || cur.label;
  el.innerHTML = `${list.list.length > 1 || cur !== list.list[0] ? `<h1 class="mtitle">${esc(cur.label)}</h1>` : ''}${optionsPanel(info, list, cur, st, S.date)}` +
    `<div class="b-sticky m-sticky"><div class="b-where"><span class="b-here">${esc(cur !== list.list[0] ? cur.label : name)}</span>` +
    `<span class="b-pz"><button data-b="pz" data-d="-1" aria-label="字體較小">A−</button><button data-b="pz" data-d="1" aria-label="字體較大">A＋</button></span>` +
    `<button class="b-pres" data-b="presider" aria-pressed="false">主禮模式</button></div>` +
    (steps.length > 1 ? `<nav class="b-steps" aria-label="彌撒步驟">${steps.map((x) => `<button data-step-go="${esc(x)}">${esc(x)}</button>`).join('')}</nav>` : '') + '</div>' +
    `<div class="mass b-rite m-rite" data-rid="mass">${body}</div>`;
  el.querySelectorAll('select[data-ms]').forEach((x) => x.onchange = () => {
    const k = x.dataset.ms, v = x.value;
    if (k === 'mass') { store.set('mass.' + S.date, { mass: v }); render(); return; }
    if (k === 'gloria' || k === 'dead') st[k] = v === '1';
    else if (k === 'ep' || k === 'bless') st[k] = v;
    else if (k === 'pf') st.pf = (v === 'p' || v === 'ep2') ? v : +v;
    else st[k] = +v;
    if (k === 'ep' && v !== 'II' && st.pf === 'ep2') st.pf = massDefaults(info, cur, S.date).pf;
    save(); const y = window.scrollY; render(); window.scrollTo(0, y);
  });
  const pan = el.querySelector('details.mpanel');
  if (pan) pan.addEventListener('toggle', () => { store.set('massPanelClosed', !pan.open); });
  if (pan && store.get('massPanelClosed', false)) pan.open = false;
  el.querySelectorAll('button[data-m]').forEach((b) => b.onclick = () => {
    const [k, a, c] = b.dataset.m.split(':');
    if (k === 'reset') { store.set('mass.' + S.date, null); render(); return; }
    if (k === 'print') { window.print(); return; }
    if (k === 'rs') { st.rs = +a; st.alt = {}; }
    if (k === 'alt') { st.alt = { ...(st.alt || {}), [a]: +c }; }
    save(); const y = window.scrollY; render(); window.scrollTo(0, y);
  });
  bindBlessings(el, { open: () => {}, rerender: () => render() });
  finish(el); zh($('#celebs'));
}
// 台灣用「週」
function finish(el) {
  const cal = currentCalendar();
  if (cal === 'tw') retext($('#celebs'), /周/g, '週');
  zh(el);
}
function retext(e, re, to) {
  if (!e) return;
  const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) if (re.test(n.nodeValue)) { re.lastIndex = 0; n.nodeValue = n.nodeValue.replace(re, to); }
  re.lastIndex = 0;
}

function shift(n) { const d = fromIso(S.date); S.date = iso(new Date(d.getTime() + n * 864e5)); render(); window.scrollTo(0, 0); }

// ---------- v54: month calendar (same as SEMPER): tap the date to open the whole month ----------
const validDate = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '') && !isNaN(Date.parse(d + 'T00:00:00Z'));
const sheetOpener = new Map();
function openSheet(el, focusEl, opener = document.activeElement) {
  sheetOpener.set(el, opener); el.hidden = false;
  if (!el.dataset.bound) {
    el.dataset.bound = '1';
    el.addEventListener('click', (e) => { if (e.target === el) closeSheet(el); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeSheet(el); } });
  }
  (focusEl || el).focus();
}
function closeSheet(el, refocus = true) { el.hidden = true; const o = sheetOpener.get(el); sheetOpener.delete(el); if (refocus && o && o.isConnected) o.focus(); }
// liturgical colour of a day — w white, r red, g green, v violet, p rose (copied from SEMPER)
function colourOf(info, choiceId) {
  const L = info.L, T = L.temporal;
  const sel = info.choices.find((c) => c.id === choiceId && c.kind === 'optional');
  const p = sel || L.primary;
  if (p.source === 'temporal' || p.source === 'movable') {
    if (['palm', 'goodfriday', 'pentecost'].includes(T.key)) return 'r';
    if (T.key === 'adv3-0' || T.key === 'lent4-0') return 'p';
    if (p.source === 'movable' || T.rank || T.key === 'holy-4') return 'w';
    if (T.season === 'adv' || T.season === 'lent' || T.season === 'tri') return 'v';
    return T.season === 'ot' ? 'g' : 'w';
  }
  if (p.rank === 'allsouls') return 'v';
  const cs = Array.isArray(p.common) ? p.common.join() : (p.common || '');
  if (/殉道/.test(cs)) return 'r';
  if (/殉道|十字聖架|聖神/.test(p.title) || (/宗徒|聖史/.test(p.title) && !/若望宗徒|若望聖史|宗座|歸化|聖母/.test(p.title))) return 'r';
  return 'w';
}
let mCur = [2026, 1];
function openMonth(opener) {
  const [y, m] = S.date.split('-').map(Number); mCur = [y, m];
  renderMonth(); openSheet($('#month'), $('#monthGrid').querySelector('.sel') || $('#monthTitle'), opener);
}
function renderMonth() {
  const [y, m] = mCur;
  $('#monthTitle').textContent = `${y}年${m}月`;
  const startDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = hkToday();
  let html = '日一二三四五六'.split('').map((x, i) => `<div class="mh${i ? '' : ' sun'}" aria-hidden="true">${x}</div>`).join('');
  for (let i = 0; i < startDow; i++) html += '<div></div>';
  for (let d = 1; d <= days; d++) {
    const date = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    let info; try { info = dayInfo(date); } catch { html += '<div></div>'; continue; }
    const cur = S.choice[date] || '';
    const sel = info.choices.find((c) => c.id === cur) || info.choices[0];
    const opt = info.choices.length > 1;
    const dow = (startDow + d - 1) % 7;
    html += `<button data-d="${date}" class="${date === S.date ? 'sel' : ''}${date === today ? ' today' : ''}${dow === 0 ? ' sun' : ''}" style="--c:var(--lc-${colourOf(info, cur)})" aria-label="${m}月${d}日 ${esc(sel.title)}${opt ? '（可選自由紀念）' : ''}"${date === S.date ? ' aria-current="date"' : ''}><span class="dn">${d}</span><span class="lcbar"></span>${opt ? '<span class="dot"></span>' : '<span class="nodot"></span>'}</button>`;
  }
  $('#monthGrid').innerHTML = html;
  $('#datePick').value = S.date;
  $('#monthGrid').querySelectorAll('button[data-d]').forEach((b) => b.onclick = () => { goDate(b.dataset.d); });
  zh($('#month'));
}
function goDate(date) {
  if (!validDate(date)) return;
  S.date = date; closeSheet($('#month'), false); render(); window.scrollTo(0, 0); $('#dateBtn').focus();
}
function initMonth() {
  const step = (n) => { let [y, m] = mCur; m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } if (y < 100 || y > 9998) return; mCur = [y, m]; renderMonth(); };
  $('#mPrev').onclick = () => step(-1);
  $('#mNext').onclick = () => step(1);
  $('#mToday').onclick = () => goDate(hkToday());
  $('#mClose').onclick = () => closeSheet($('#month'));
  $('#datePick').onchange = (e) => { if (validDate(e.target.value)) goDate(e.target.value); };
  let x0 = null;   // swipe left/right to change month
  $('#monthGrid').addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  $('#monthGrid').addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); });
}

function applyPrefs() {
  const root = document.documentElement;
  root.style.setProperty('--fs', store.get('fs', 19) + 'px');
  root.style.setProperty('--pz', store.get('pz', 1.25));
  const th = store.get('theme', null); if (th) root.dataset.theme = th; else delete root.dataset.theme;
  document.body.classList.toggle('norubrics', !store.get('rubrics', true));
  $('#rubrics').checked = store.get('rubrics', true);
  $('#showWelcome').checked = !store.get('skipWelcome', false);
  document.querySelectorAll('[data-theme]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.theme === (th || '')));
  document.querySelectorAll('[data-script]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.script === store.get('script', 't')));
  const ft = store.get('font', 'ming'); if (ft === 'ming') delete root.dataset.font; else root.dataset.font = ft;
  document.querySelectorAll('[data-font]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.font === ft));
}
function renderCalendars() {
  const el = $('#calendars'); if (!el) return;
  const order = ['general', 'hk', 'mo', 'tw'];
  el.innerHTML = calendarList().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).map((c) => `<button class="pill" data-cal="${c.id}" aria-pressed="${c.id === currentCalendar()}">${esc(c.name)}</button>`).join('');
  el.querySelectorAll('[data-cal]').forEach((b) => b.onclick = () => { store.set('cal', b.dataset.cal); setCalendar(b.dataset.cal); renderCalendars(); render(); });
  zh(el);
}

async function main() {
  parseHash();
  applyPrefs();
  $('#dateBtn').onclick = (e) => openMonth(e.currentTarget);
  initMonth();
  $('#menuBtn').onclick = () => { $('#settings').hidden = false; };
  $('#closeSettings').onclick = () => { $('#settings').hidden = true; };
  $('#settings').onclick = (e) => { if (e.target.id === 'settings') $('#settings').hidden = true; };
  document.querySelectorAll('[data-fs]').forEach((b) => b.onclick = () => { store.set('fs', Math.max(14, Math.min(30, store.get('fs', 19) + Number(b.dataset.fs)))); applyPrefs(); });
  document.querySelectorAll('[data-theme]').forEach((b) => b.onclick = () => { store.set('theme', b.dataset.theme); applyPrefs(); });
  document.querySelectorAll('[data-font]').forEach((b) => b.onclick = () => { store.set('font', b.dataset.font); applyPrefs(); });
  $('#showWelcome').onchange = (e) => { store.set('skipWelcome', !e.target.checked); };
  $('#rubrics').onchange = (e) => { store.set('rubrics', e.target.checked); applyPrefs(); };
  document.addEventListener('keydown', (e) => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (S.book !== 'm' || document.body.classList.contains('presider') || !$('#month').hidden) return; if (e.key === 'ArrowLeft') shift(-1); if (e.key === 'ArrowRight') shift(1); });
  window.addEventListener('hashchange', () => { parseHash(); render(); });
  document.querySelectorAll('[data-script]').forEach((b) => b.onclick = async () => {
    const was = store.get('script', 't'); store.set('script', b.dataset.script); applyPrefs();
    if (was === b.dataset.script) return;
    if (b.dataset.script === 't') { location.reload(); return; }
    await loadT2S(); zh(); });
  const W = $('#welcome');
  const closeWelcome = () => { if (!W || W.hidden) return; W.classList.add('out'); setTimeout(() => { W.hidden = true; }, 400); };
  if (store.get('skipWelcome', false)) W.hidden = true;
  $('#welcomeGo').onclick = () => { if ($('#welcomeSkip').checked) { store.set('skipWelcome', true); applyPrefs(); } closeWelcome(); };
  await Promise.all([loadCalendar(), loadT2S()]);
  setCalendar(store.get('cal', 'hk'));
  renderCalendars();
  zh();
  render();
  if (navigator.serviceWorker && navigator.serviceWorker.register && location.protocol !== 'file:') try {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) { $('#update').hidden = false; $('#updateBtn').onclick = () => w.postMessage('skip'); } }); });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.serviceWorker.getRegistration().then((r) => r && r.update()); });
  } catch (e) { /* offline caching unavailable in this browser */ }
}
main();
