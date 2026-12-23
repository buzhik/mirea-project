#!/usr/bin/env python3
"""Собирает public/index.html из исходного src/tutor.html.

Запуск:  python3 scripts/build_frontend.py [путь/к/tutor.html]
По умолчанию берётся ../tutor.html рядом с папкой проекта или src/tutor.html.
Скрипт вносит небольшие правки, чтобы приложение работало на своём сервере:
подключает прослойку host-shim.js, PWA-манифест, лимит учеников и т. п.
Если какую-то правку применить не удалось, скрипт остановится с ошибкой.
"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
cands = [pathlib.Path(sys.argv[1])] if len(sys.argv) > 1 else [ROOT / "src" / "tutor.html", ROOT.parent / "tutor.html"]
src = next((p for p in cands if p.exists()), None)
if not src:
    sys.exit("Не найден tutor.html: " + ", ".join(map(str, cands)))
s = src.read_text(encoding="utf-8")

HEAD = """<meta name="theme-color" content="#5A46DE">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Scorly">
<script>try{document.documentElement.dataset.theme=localStorage.getItem("theme")==="dark"?"dark":"light";document.documentElement.dataset.subj=(function(v){return v==="rus"||v==="inf"?v:"math"})(localStorage.getItem("tj_subj"))}catch(e){document.documentElement.dataset.theme="light"}</script>
<script src="/js/blocked.js"></script>
<script src="/js/host-shim.js"></script>
"""

ADD_LIMIT = (
    'function addStu(){const n=v("n").trim().slice(0,80);if(!n)return;'
    'const PL=window.__plan;if(PL&&PL.plan!=="pro"&&RAW.students.length>=PL.limits.students)'
    '{if(window.paywall)paywall("students");else flash("На бесплатном тарифе — до "+PL.limits.students+" учеников");return}'
)

GX_GUARD = (
    'async function gxRun(kind){const e=GX.exam,S2=GXS[e];if(GX.busy)return;'
    'const PL=window.__plan;if(PL&&(PL.usage.tasks||0)>=PL.limits.tasks){if(PL.plan==="pro"){if(PL.tier!=="max"&&window.paywall)paywall("tasks");else flash("Лимит заданий на этот месяц исчерпан — он обновится 1-го числа")}'
    'else if(window.paywall)paywall("tasks");else flash("Бесплатные задания на этот месяц закончились");return}'
)

PATCHES = [
    ("const done=sid=>new Set(S.lessons.filter(l=>l.sid==sid).flatMap(l=>l.topics||[]));", "const done=sid=>new Set([...S.lessons.filter(l=>l.sid==sid).flatMap(l=>l.topics||[]),...Object.keys((S.td||{})[sid]||{})]);"),
    ("const tp=sid=>{const g=stu(sid)?.grade;return S.topics.filter(t=>!t.g||!g||t.g==g)};", "const tp=sid=>{const g=stu(sid)?.grade;return S.topics.filter(t=>t.sids&&t.sids.length?t.sids.includes(sid):(!t.g||!g||t.g==g))};"),
    ('function typesetMath(){if(tab!="gen"&&tab!="mat")return;', 'function typesetMath(){if(tab!="gen"&&tab!="mat"&&tab!="ege"&&tab!="oge"&&tab!="bank"&&tab!="ai"&&tab!="home"&&tab!="cards"&&tab!="hw"&&tab!="board")return;'),
    ("около 3–4 минут", "обычно меньше минуты"),
    ("около 1–2 минут", "несколько секунд"),
    ('opt([[3,"по 3 на номер"],[5,', 'opt([[1,"по 1 на номер"],[3,"по 3 на номер"],[5,'),
    ("![3,5,10,20].includes(+GX.cnt))GX.cnt=5", "![1,3,5,10,20].includes(+GX.cnt))GX.cnt=5"),
    ('function stUpd(){const el=document.getElementById("st");if(el)el.textContent=Date.now()<FLT?FL:status}',
     'function stUpd(){const el=document.getElementById("st");if(el){const f=Date.now()<FLT;el.textContent=f?FL:status;el.classList.toggle("fl",f)}}'),
    ('</svg>Scorly</h1>', '</svg><span class="ttl">Scorly</span></h1>'),
    ('Задания составляет ИИ — ${ISS()?"если ответ вызывает сомнение, нажмите «Перепроверить ответы».":"перед выдачей ученику пробегайте ответы глазами."}', 'Задания составляются автоматически с проверенными ответами${ISS()?".":" — перед выдачей ученику всё же пробегайте их глазами."}'),
    ("async function gxRun(kind){const e=GX.exam,S2=GXS[e];if(GX.busy)return;", GX_GUARD),
    ('<meta name="app:viewport-fit-sides" content="cover">\n', HEAD),
    ("const PART=60000,", "const PART=1000000,"),
    # v35: KaTeX сначала со своего сервера (public/vendor/katex, скачивается при сборке Docker), иначе с CDN
    ('function loadKX(){if(KX)return;KX=1;const a=document.createElement("script");a.src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/"+KV+"/katex.min.js";a.onload=()=>{const b=document.createElement("script");b.src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/"+KV+"/contrib/auto-render.min.js";b.onload=()=>{glueMathPatch();typesetMath()};document.head.appendChild(b)};document.head.appendChild(a)}',
     'function loadKX(){if(KX)return;KX=1;const LOC="/vendor/katex/";const ld=(src,ok,bad)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=bad;document.head.appendChild(s)};ld(LOC+"katex.min.js",()=>ld(LOC+"contrib/auto-render.min.js",()=>{glueMathPatch();typesetMath()},()=>{KX=0}),()=>{KX=0})}'),
    # v151: доска, уроки 1–11, тренажёр справочника, пробник, сочинение, собеседование, страница репетитора, аналитика группы и
    # правила русского (rus/data.js) убраны из списка — их грузит public/js/lazy151.js после первого экрана (список в src/tutor.html, data-lazy)
    # v34: вкладка «ДЗ» (public/js/hw.js)
    ('news:()=>typeof vNews=="function"?vNews():""}[tab]();', 'news:()=>typeof vNews=="function"?vNews():"",hw:()=>typeof vHw=="function"?vHw():"",chat:()=>typeof vChat=="function"?vChat():"",board:()=>typeof vBoard=="function"?vBoard():"",mock:()=>typeof vMock=="function"?vMock():"",fav:()=>typeof vFav=="function"?vFav():"",ai:()=>typeof vAi=="function"?vAi():"",grp:()=>typeof vGrp=="function"?vGrp():""}[tab]();'),
    ('function addStu(){const n=v("n").trim().slice(0,80);if(!n)return;', ADD_LIMIT),
    ("</script>\n</body>", '</script>\n<script src="/js/exams.js"></script>\n<script src="/js/cabinets.js"></script>\n<script src="/js/role.js"></script>\n<script src="/js/hw.js"></script>\n<script src="/js/chat.js"></script>\n<script src="/js/call.js"></script>\n<script src="/js/extras.js"></script>\n<script src="/js/ui.js"></script>\n<script src="/js/work.js"></script>\n<script src="/js/nav.js"></script>\n<script src="/js/ege/oge15fig.js"></script>\n<script src="/js/ege/fipifig.js"></script>\n<script src="/js/ege/basefig.js"></script>\n<script src="/js/ege/figs.js"></script>\n<script src="/js/ege/base-oge.js"></script>\n<script src="/js/ege/extra-th.js"></script>\n<script src="/js/ege/theory.js"></script>\n<script src="/js/news.js"></script>\n<script src="/js/help.js"></script>\n<script src="/js/bank.js"></script>\n<script src="/js/aisolve.js"></script>\n<script src="/js/cards-traps.js"></script><script src="/js/cards.js"></script>\n<script src="/js/feedback.js"></script>\n<script src="/js/study.js"></script>\n<script src="/js/track.js"></script>\n<script src="/js/live.js"></script>\n<script src="/js/profile.js"></script>\n<script src="/js/rus.js"></script>\n<script src="/js/inf.js"></script>\n<script src="/js/whatsnew.js"></script>\n<script src="/js/invite.js"></script>\n<script src="/js/parent.js"></script>\n<script src="/js/forecast.js"></script>\n<script src="/js/review.js"></script>\n</body>'),
    # визуальный слой кабинета (палитра и анимации лендинга) — после встроенных стилей
    ("</style>\n</head>", '</style>\n<link rel="stylesheet" href="/css/app.css">\n<link rel="stylesheet" href="/css/rus.css">\n<link rel="stylesheet" href="/css/inf.css">\n</head>'),
    ("Времена глаголов&#10;Артикли&#10;Условные предложения", "Квадратные уравнения&#10;Теорема Пифагора&#10;Производная"),
    ('flash("⚠️ Не загрузилось: "+(e.code||e.message||e))', 'flash("⚠️ Не загрузилось: "+(e.message||e.code||e))'),
    ("нет разрешения на генерацию — разрешите его в меню разрешений страницы", "генерация сейчас недоступна"),
    # «похожие на образец»: точный аналог — тот же ход решения, другие числа
    ("и составь ${m} НОВЫХ заданий того же типа и уровня, с другими числами и сюжетами. Образец не повторяй.",
     "и составь ${m} НОВЫХ заданий того же типа и уровня — точных аналогов образца: та же математическая суть, та же структура условия и тот же вопрос; решение идёт теми же шагами в том же порядке и даёт ответ того же вида. Меняй только числа (подбирай их так, чтобы ответ был целым числом или конечной десятичной дробью и все промежуточные вычисления оставались «красивыми») и, если уместно, бытовые детали сюжета (например, автомобили — на поезда или самолёты). Если в образце есть рисунок, составь рисунок с новыми данными. Образец не повторяй."),
    # пустые экраны «Сначала добавьте ученика» — функция noStu() в src/tutor.html (v137: своя по предмету)
    # подпись точки, совпадающей с центром фигуры (центр O вписанной окружности), не должна закрывать точку
]

for old, new in PATCHES:
    n = s.count(old)
    if n == 0:
        sys.exit(f"Правка не применилась (нет фрагмента): {old[:70]!r}")
    s = s.replace(old, new)

out = ROOT / "public" / "index.html"
out.write_text(s, encoding="utf-8")
print(f"Готово: {out} ({len(s)//1024} КБ) из {src}")
