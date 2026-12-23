/* «Карточки» — повторение формул и теорем методом карточек.
   Режимы: «Выбери карточку» (4 варианта, можно наоборот: по формуле найти название) и «Учить» (переворот карточки, «Знаю / Повторить»).
   Прогресс по каждой карточке (коробки Лейтнера 0–3) хранится в браузере ученика.
   v146: прогресс — на сервере (/api/cards, server/src/review.js), повторы планируются по FSRS: карточка, которую пора
   повторить, идёт первой. Браузер хранит копию (коробки, сроки) и очередь неотправленных ответов — без сети всё работает,
   ответы уйдут при следующей связи. При первом входе старый прогресс из браузера переносится на сервер. */
(function () {
  "use strict";
  const r = String.raw;
  const DECKS = [
    { id: "trig", t: "Тригонометрия", ex: "ЕГЭ", ic: "∿", g: "linear-gradient(135deg,#6A4CF0,#2F6BEA)", items: [
      [r`$\sin^2\alpha+\cos^2\alpha$`, r`$1$`], [r`$\operatorname{tg}\alpha$`, r`$\dfrac{\sin\alpha}{\cos\alpha}$`], [r`$1+\operatorname{tg}^2\alpha$`, r`$\dfrac{1}{\cos^2\alpha}$`],
      [r`$\sin2\alpha$`, r`$2\sin\alpha\cos\alpha$`], [r`$\cos2\alpha$`, r`$\cos^2\alpha-\sin^2\alpha$`], [r`$\cos2\alpha$ через $\sin\alpha$`, r`$1-2\sin^2\alpha$`],
      [r`$\sin(\alpha+\beta)$`, r`$\sin\alpha\cos\beta+\cos\alpha\sin\beta$`], [r`$\cos(\alpha+\beta)$`, r`$\cos\alpha\cos\beta-\sin\alpha\sin\beta$`],
      [r`$\sin(\pi-\alpha)$`, r`$\sin\alpha$`], [r`$\cos(\pi-\alpha)$`, r`$-\cos\alpha$`], [r`$\sin\left(\dfrac{\pi}{2}-\alpha\right)$`, r`$\cos\alpha$`],
      [r`$\cos\dfrac{\pi}{3}$`, r`$\dfrac12$`], [r`$\sin\dfrac{\pi}{3}$`, r`$\dfrac{\sqrt3}{2}$`], [r`$\cos\dfrac{\pi}{4}$`, r`$\dfrac{\sqrt2}{2}$`], [r`$\operatorname{tg}\dfrac{\pi}{6}$`, r`$\dfrac{\sqrt3}{3}$`],
      [r`Решения уравнения $\sin x=a$`, r`$x=(-1)^n\arcsin a+\pi n$`], [r`Решения уравнения $\cos x=a$`, r`$x=\pm\arccos a+2\pi n$`], [r`Решения уравнения $\operatorname{tg}x=a$`, r`$x=\operatorname{arctg}a+\pi n$`],
    ] },
    { id: "log", t: "Логарифмы", ex: "ЕГЭ", ic: "log", g: "linear-gradient(135deg,#2F6BEA,#22A6D8)", items: [
      [r`$\log_a b=c$ означает, что…`, r`$a^c=b$`], [r`$a^{\log_a b}$`, r`$b$`], [r`$\log_a(bc)$`, r`$\log_a b+\log_a c$`], [r`$\log_a\dfrac{b}{c}$`, r`$\log_a b-\log_a c$`],
      [r`$\log_a b^k$`, r`$k\log_a b$`], [r`$\log_{a^k} b$`, r`$\dfrac1k\log_a b$`], [r`$\log_a b$ — переход к основанию $c$`, r`$\dfrac{\log_c b}{\log_c a}$`], [r`$\log_a b\cdot\log_b c$`, r`$\log_a c$`],
      [r`$\log_a 1$`, r`$0$`], [r`$\log_a a$`, r`$1$`], [r`$\lg 1000$`, r`$3$`], [r`$\log_2\dfrac18$`, r`$-3$`], [r`Когда определён $\log_a b$`, r`$b>0,\ a>0,\ a\neq1$`],
    ] },
    { id: "pow", t: "Степени и корни", ex: "ЕГЭ · ОГЭ", ic: "xⁿ", g: "linear-gradient(135deg,#8A4CF0,#C24CD8)", items: [
      [r`$a^m\cdot a^n$`, r`$a^{m+n}$`], [r`$a^m:a^n$`, r`$a^{m-n}$`], [r`$(a^m)^n$`, r`$a^{mn}$`], [r`$(ab)^n$`, r`$a^nb^n$`], [r`$a^{-n}$`, r`$\dfrac{1}{a^n}$`], [r`$a^0$ при $a\neq0$`, r`$1$`],
      [r`$a^{\frac{m}{n}}$`, r`$\sqrt[n]{a^m}$`], [r`$\sqrt{ab}$ при $a,b\geq0$`, r`$\sqrt a\cdot\sqrt b$`], [r`$\sqrt{a^2}$`, r`$|a|$`], [r`$(\sqrt a)^2$ при $a\geq0$`, r`$a$`],
      [r`$\sqrt[n]{a}\cdot\sqrt[n]{b}$`, r`$\sqrt[n]{ab}$`], [r`$\left(\dfrac ab\right)^{-n}$`, r`$\left(\dfrac ba\right)^n$`],
    ] },
    { id: "der", t: "Производные", ex: "ЕГЭ", ic: "f′", g: "linear-gradient(135deg,#4630CF,#6A4CF0)", items: [
      [r`$(C)'$`, r`$0$`], [r`$(x^n)'$`, r`$nx^{n-1}$`], [r`$(\sqrt x)'$`, r`$\dfrac{1}{2\sqrt x}$`], [r`$\left(\dfrac1x\right)'$`, r`$-\dfrac{1}{x^2}$`], [r`$(\sin x)'$`, r`$\cos x$`], [r`$(\cos x)'$`, r`$-\sin x$`],
      [r`$(\operatorname{tg}x)'$`, r`$\dfrac{1}{\cos^2x}$`], [r`$(e^x)'$`, r`$e^x$`], [r`$(a^x)'$`, r`$a^x\ln a$`], [r`$(\ln x)'$`, r`$\dfrac1x$`], [r`$(\log_a x)'$`, r`$\dfrac{1}{x\ln a}$`],
      [r`$(uv)'$`, r`$u'v+uv'$`], [r`$\left(\dfrac uv\right)'$`, r`$\dfrac{u'v-uv'}{v^2}$`], [r`$\bigl(f(kx+b)\bigr)'$`, r`$k\,f'(kx+b)$`],
      [r`Уравнение касательной в точке $x_0$`, r`$y=f(x_0)+f'(x_0)(x-x_0)$`], [r`Геометрический смысл $f'(x_0)$`, r`угловой коэффициент касательной: $f'(x_0)=\operatorname{tg}\alpha$`], [r`Физический смысл $x'(t)$`, r`скорость $v(t)$`],
    ] },
    { id: "int", t: "Первообразные", ex: "ЕГЭ", ic: "∫", g: "linear-gradient(135deg,#22A6D8,#5A46DE)", items: [
      [r`Первообразная для $x^n$ $(n\neq-1)$`, r`$\dfrac{x^{n+1}}{n+1}+C$`], [r`Первообразная для $\dfrac1x$`, r`$\ln|x|+C$`], [r`Первообразная для $\cos x$`, r`$\sin x+C$`], [r`Первообразная для $\sin x$`, r`$-\cos x+C$`],
      [r`Первообразная для $e^x$`, r`$e^x+C$`], [r`Первообразная для $\dfrac{1}{\cos^2x}$`, r`$\operatorname{tg}x+C$`], [r`Первообразная для числа $k$`, r`$kx+C$`], [r`Первообразная для $f(kx+b)$`, r`$\dfrac1k F(kx+b)+C$`],
      [r`Площадь криволинейной трапеции на $[a;b]$`, r`$F(b)-F(a)$`], [r`Связь $F$ и $f$`, r`$F'(x)=f(x)$`],
    ] },
    { id: "plan", t: "Теоремы планиметрии", ex: "ЕГЭ · ОГЭ", ic: "△", g: "linear-gradient(135deg,#5A46DE,#2F6BEA)", items: [
      [r`Теорема Пифагора`, r`$c^2=a^2+b^2$`], [r`Теорема косинусов`, r`$a^2=b^2+c^2-2bc\cos\alpha$`], [r`Теорема синусов`, r`$\dfrac{a}{\sin\alpha}=2R$`], [r`Сумма углов треугольника`, r`$180^\circ$`],
      [r`Сумма углов выпуклого $n$-угольника`, r`$180^\circ(n-2)$`], [r`Вписанный угол`, r`равен половине центрального угла, опирающегося на ту же дугу`], [r`Вписанный угол, опирающийся на диаметр`, r`$90^\circ$`],
      [r`Касательная к окружности и радиус в точку касания`, r`перпендикулярны`], [r`Отрезки касательных из одной точки`, r`равны`], [r`Хорды $AB$ и $CD$ пересекаются в точке $E$`, r`$AE\cdot EB=CE\cdot ED$`],
      [r`Касательная $AK$ и секущая $ABC$ из точки $A$`, r`$AK^2=AB\cdot AC$`], [r`Средняя линия треугольника`, r`параллельна стороне и равна её половине`], [r`Средняя линия трапеции`, r`$\dfrac{a+b}{2}$`],
      [r`Вписанный четырёхугольник`, r`суммы противоположных углов равны $180^\circ$`], [r`Описанный четырёхугольник`, r`суммы противоположных сторон равны`], [r`Биссектриса угла треугольника`, r`делит сторону в отношении прилежащих сторон`],
      [r`Точка пересечения медиан`, r`делит каждую медиану в отношении $2:1$ от вершины`], [r`Медиана к гипотенузе`, r`равна половине гипотенузы`], [r`Катет против угла $30^\circ$`, r`равен половине гипотенузы`],
    ] },
    { id: "area", t: "Площади фигур", ex: "ЕГЭ · ОГЭ", ic: "▱", g: "linear-gradient(135deg,#C24CD8,#5A46DE)", items: [
      [r`Треугольник: основание и высота`, r`$\dfrac12ah$`], [r`Треугольник: две стороны и угол между ними`, r`$\dfrac12ab\sin\gamma$`], [r`Формула Герона`, r`$\sqrt{p(p-a)(p-b)(p-c)}$`],
      [r`Площадь через радиус вписанной окружности`, r`$pr$`], [r`Площадь через радиус описанной окружности`, r`$\dfrac{abc}{4R}$`], [r`Равносторонний треугольник со стороной $a$`, r`$\dfrac{a^2\sqrt3}{4}$`],
      [r`Параллелограмм`, r`$ah$`], [r`Ромб через диагонали`, r`$\dfrac12d_1d_2$`], [r`Трапеция`, r`$\dfrac{a+b}{2}\cdot h$`], [r`Четырёхугольник через диагонали и угол между ними`, r`$\dfrac12d_1d_2\sin\varphi$`],
      [r`Квадрат через диагональ`, r`$\dfrac{d^2}{2}$`], [r`Круг`, r`$\pi r^2$`], [r`Длина окружности`, r`$2\pi r$`], [r`Сектор с углом $\alpha$`, r`$\dfrac{\pi r^2\alpha}{360^\circ}$`],
    ] },
    { id: "stereo", t: "Стереометрия", ex: "ЕГЭ", ic: "⬡", g: "linear-gradient(135deg,#2F6BEA,#6A4CF0)", items: [
      [r`Объём куба`, r`$a^3$`], [r`Объём прямоугольного параллелепипеда`, r`$abc$`], [r`Объём призмы`, r`$S_{осн}\cdot h$`], [r`Объём пирамиды`, r`$\dfrac13S_{осн}\cdot h$`],
      [r`Объём цилиндра`, r`$\pi r^2h$`], [r`Объём конуса`, r`$\dfrac13\pi r^2h$`], [r`Объём шара`, r`$\dfrac43\pi R^3$`], [r`Площадь сферы`, r`$4\pi R^2$`],
      [r`Боковая поверхность цилиндра`, r`$2\pi rh$`], [r`Боковая поверхность конуса`, r`$\pi rl$`], [r`Диагональ прямоугольного параллелепипеда`, r`$d^2=a^2+b^2+c^2$`],
      [r`Отношение объёмов подобных тел`, r`$k^3$`], [r`Отношение площадей подобных фигур`, r`$k^2$`],
    ] },
    { id: "prob", t: "Вероятность", ex: "ЕГЭ · ОГЭ", ic: "⚄", g: "linear-gradient(135deg,#22A6D8,#2F6BEA)", items: [
      [r`Классическое определение вероятности`, r`$P=\dfrac{m}{n}$`], [r`Противоположное событие`, r`$P(\overline A)=1-P(A)$`], [r`$P(A+B)$ для несовместных событий`, r`$P(A)+P(B)$`],
      [r`$P(A+B)$ для совместных событий`, r`$P(A)+P(B)-P(AB)$`], [r`$P(AB)$ для независимых событий`, r`$P(A)\cdot P(B)$`], [r`Условная вероятность $P(A\mid B)$`, r`$\dfrac{P(AB)}{P(B)}$`],
      [r`Формула полной вероятности`, r`$P(A)=\sum P(H_i)\,P(A\mid H_i)$`], [r`Хотя бы один успех в $n$ независимых опытах`, r`$1-q^n$`], [r`Ровно $k$ успехов из $n$ (схема Бернулли)`, r`$C_n^k p^k q^{n-k}$`],
      [r`Число сочетаний $C_n^k$`, r`$\dfrac{n!}{k!\,(n-k)!}$`], [r`Математическое ожидание`, r`$E(X)=\sum x_ip_i$`], [r`Дисперсия`, r`$D(X)=E(X^2)-\bigl(E(X)\bigr)^2$`],
    ] },
    { id: "alg", t: "Алгебра ОГЭ", ex: "ОГЭ", ic: "a²", g: "linear-gradient(135deg,#6A4CF0,#22A6D8)", items: [
      [r`$(a+b)^2$`, r`$a^2+2ab+b^2$`], [r`$(a-b)^2$`, r`$a^2-2ab+b^2$`], [r`$a^2-b^2$`, r`$(a-b)(a+b)$`], [r`$a^3+b^3$`, r`$(a+b)(a^2-ab+b^2)$`], [r`$a^3-b^3$`, r`$(a-b)(a^2+ab+b^2)$`],
      [r`Дискриминант $ax^2+bx+c$`, r`$D=b^2-4ac$`], [r`Корни квадратного уравнения`, r`$x=\dfrac{-b\pm\sqrt D}{2a}$`], [r`Теорема Виета: $x_1+x_2$`, r`$-\dfrac{b}{a}$`], [r`Теорема Виета: $x_1\cdot x_2$`, r`$\dfrac{c}{a}$`],
      [r`Разложение $ax^2+bx+c$ на множители`, r`$a(x-x_1)(x-x_2)$`], [r`Абсцисса вершины параболы`, r`$x_0=-\dfrac{b}{2a}$`], [r`$n$-й член арифметической прогрессии`, r`$a_n=a_1+d(n-1)$`],
      [r`Сумма $n$ членов арифметической прогрессии`, r`$S_n=\dfrac{a_1+a_n}{2}\cdot n$`], [r`$n$-й член геометрической прогрессии`, r`$b_n=b_1q^{n-1}$`], [r`Сумма $n$ членов геометрической прогрессии`, r`$S_n=\dfrac{b_1(q^n-1)}{q-1}$`],
    ] },
  ];
  window.FC_DECKS = DECKS;

  // ---------- состояние ----------
  const LSK = () => "tj_cards_" + ((window.__plan && window.__plan.email) || "guest");
  const load = () => { try { return JSON.parse(localStorage.getItem(LSK()) || "{}"); } catch (e) { return {}; } };
  const save = (o) => { try { localStorage.setItem(LSK(), JSON.stringify(o)); } catch (e) {} };
  // v146: сроки повторов (с сервера) и очередь ответов, ещё не отправленных на сервер
  const lsJ = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } };
  const lsS = (k, v) => { try { localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } catch (e) {} };
  const DK = () => LSK() + "_due", QK = () => LSK() + "_q", MK = () => LSK() + "_srv";
  const dueOf = (d, k) => ((lsJ(DK(), {})[d] || {})[k]) || 0;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // текст с формулами: экранируем всё, кроме содержимого $…$ (его отрисует KaTeX)
  const M = (s) => E(s);
  const shuffle = (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  // v38: уровни сложности. easy — ответы из других карточек колоды; mid — похожие формулы (другой знак, коэффициент, sin↔cos…);
  // hard — 6 вариантов, среди них «ловушки» — типичные ошибки учеников (cards-traps.js) + похожие формулы.
  const LV = [["easy", "🟢 Лёгкий", "4 варианта — ответы из других карточек колоды, заметно различаются"], ["mid", "🟡 Средний", "4 варианта — похожие формулы: другой знак, коэффициент, sin вместо cos"], ["hard", "🔴 Сложный", "6 вариантов — типичные ошибки учеников и похожие формулы, отличить непросто"]];
  const lvLoad = () => { try { const v = localStorage.getItem("tj_cards_lvl"); return LV.some((l) => l[0] === v) ? v : "mid"; } catch (e) { return "mid"; } };
  const lvName = (k) => (LV.find((l) => l[0] === k) || LV[1])[1];
  const FC = { view: "list", filter: "all", deck: null, mode: "quiz", rev: false, q: [], i: 0, score: 0, streak: 0, best: 0, wrong: [], locked: false, flip: false, level: lvLoad() };

  // ---------- похожие неверные формулы (средний/сложный уровень) ----------
  const BR = (s) => { let d = 0; for (const c of s) { if (c === "{") d++; else if (c === "}" && --d < 0) return false; } return d === 0 && (s.match(/\$/g) || []).length % 2 === 0 && !/\$\$/.test(s); };
  function mutate(a) {
    const out = [], seen = new Set([a]);
    // одинаковые по смыслу записи (2 sin·cos = 2 cos·sin, дробь со знаменателем 1, −0) не считаем вариантами
    const norm = (s) => s.replace(/\\cos(\\?[a-z]+)\\sin(\\?[a-z]+)/g, (m, x, y) => (x === y ? `\\sin${x}\\cos${y}` : m));
    const okm = (s) => !/-0(?![.,\d])/.test(s) && !/\\dfrac\{[^{}]*\}\{1\}/.test(s) && !/\\dfrac\{([^{}]+)\}\{\1\}/.test(s) && norm(s) !== norm(a);
    const add = (s) => { if (s && !seen.has(s) && BR(s) && okm(s)) { seen.add(s); out.push(s); } };
    // each: каждое вхождение по отдельности → отдельный вариант; fn(match, prevChar, nextChar) → замена или null
    const each = (re, fn) => { const g = new RegExp(re.source, "g"); let m; while ((m = g.exec(a))) { const r = fn(m, a[m.index - 1] || "", a[m.index + m[0].length] || ""); if (r != null) add(a.slice(0, m.index) + r + a.slice(m.index + m[0].length)); if (!m[0].length) g.lastIndex++; } };
    const all = (re, to) => add(a.replace(re, to));
    const formula = /^\$[^$]*\$$/.test(a), hasEq = /=/.test(a);
    // знак: + ↔ −
    each(/\+(?!C\$)/, (m, p) => (p === "^" ? null : "-"));
    each(/-/, (m, p) => (p === "^" || p === "{" || p === "(" || p === "=" || p === "$" || p === "" ? null : "+"));
    each(/^\$-/, () => "$"); if (formula && !hasEq && !/^\$-/.test(a)) add("$-" + a.slice(1));
    // sin ↔ cos (одно вхождение и все), tg ↔ ctg, arcsin ↔ arccos
    each(/\\(sin|cos)(?![a-z])/, (m) => (m[1] === "sin" ? "\\cos" : "\\sin"));
    all(/\\(sin|cos)(?![a-z])/g, (m, f) => (f === "sin" ? "\\cos" : "\\sin"));
    all(/\\operatorname\{(tg|ctg)\}/g, (m, f) => `\\operatorname{${f === "tg" ? "ctg" : "tg"}}`);
    all(/\\(arcsin|arccos)/g, (m, f) => (f === "arcsin" ? "\\arccos" : "\\arcsin"));
    // дробь перевернуть / «забыть»
    each(/\\dfrac\{([^{}]*)\}\{([^{}]*)\}/, (m) => `\\dfrac{${m[2]}}{${m[1]}}`);
    each(/\\dfrac(\d)(\d)/, (m) => (m[1] === "1" ? null : `\\dfrac${m[2]}${m[1]}`));
    each(/\\dfrac ([a-z])([a-z])/, (m) => `\\dfrac ${m[2]}${m[1]}`);
    each(/\\dfrac1([a-z])/, (m) => m[1]);
    each(/\\dfrac1(\d)/, (m) => `\\dfrac1${+m[1] + 1}`);
    each(/\\dfrac1(\d)/, (m) => (+m[1] > 2 ? `\\dfrac1${+m[1] - 1}` : null));
    each(/\\dfrac\{1\}\{([^{}]*)\}/, (m) => m[1]);
    each(/^\$\\dfrac\d\d/, () => "$");
    // коэффициенты и показатели
    const DIG = { 0: "1", 1: "2", 2: "4", 3: "2", 4: "2", 5: "4", 6: "3", 7: "6", 8: "4", 9: "3" };
    each(/\d/, (m, p, n) => (p === "_" || /\d/.test(p) || /\d/.test(n) || (m[0] === "1" && p === "{" && n === "}") ? null : DIG[m[0]]));
    each(/^\$(\d)(?=\\|[a-z(])/, () => "$");
    if (formula && !hasEq && /^\$[\\a-z(]/.test(a) && !/^\$\\dfrac/.test(a)) { add("$2" + a.slice(1)); add("$\\dfrac12" + a.slice(1)); }
    each(/\^n(?![a-z])/, () => "^{n-1}"); each(/\^\{n-1\}/, () => "^n"); each(/\^\{n\+1\}/, () => "^n"); each(/\^\{-n\}/, () => "^n");
    each(/\^2(?!\d)/, (m, p, n) => (/[a-z]/i.test(n) ? " " : "")); each(/\^3(?!\d)/, () => "^2");
    each(/\^\{([a-z])\+([a-z])\}/, (m) => `^{${m[1]}${m[2]}}`); each(/\^\{([a-z])([a-z])\}/, (m) => `^{${m[1]}+${m[2]}}`);
    each(/\^n([a-z])\^n/, (m) => m[1] + "^n");
    // первообразные, корни, модули, логарифмы, периоды
    each(/\+C\$/, () => "$");
    each(/\\sqrt(\d)/, (m) => m[1]); each(/\\sqrt\{([^{}]*)\}/, (m) => m[1]);
    each(/\|([^|]+)\|/, (m, p) => (/[a-z]/i.test(p) ? " " : "") + m[1]);
    each(/\\ln a/, () => "\\ln x"); each(/\\ln x/, () => "\\ln a"); each(/\\ln a\$/, () => "$");
    each(/\(-1\)\^n/, () => ""); each(/\\pm/, () => ""); if (hasEq && !/\\pm|\(-1\)/.test(a) && /\\arc/.test(a)) add(a.replace("=", "=\\pm"));
    each(/\\pi n/, (m, p) => (p === "2" ? null : "2\\pi n")); each(/2\\pi n/, () => "\\pi n");
    each(/180\^\\circ/, () => "360^\\circ"); each(/180\^\\circ/, () => "90^\\circ"); each(/360\^\\circ/, () => "180^\\circ"); each(/90\^\\circ/, () => "180^\\circ"); each(/90\^\\circ/, () => "45^\\circ");
    each(/=2R/, () => "=R"); each(/^\$k\\,/, () => "$");
    each(/\\cdot/, () => "+");
    each(/\(([^()]*)\)\(([^()]*)\)/, (m) => `(${m[1]})^2`); each(/\(([^()]*)\)\(([^()]*)\)/, (m) => `(${m[2]})^2`);
    each(/u'v\+uv'/, () => "u'v'"); each(/u'v-uv'/, () => "uv'-u'v");
    return shuffle(out);
  }
  window.FC_mutate = mutate;
  const boxOf = (d, k) => ((load()[d] || {})[k] || 0);
  const setBox = (d, k, v) => { const o = load(); (o[d] ||= {})[k] = Math.max(0, Math.min(3, v)); save(o); };
  const learned = (d) => d.items.filter((_, k) => boxOf(d.id, k) >= 2).length;
  const DAYMS = 864e5, GUESS = [1, 3, 8, 21]; // срок до ответа сервера: примерно как FSRS
  /** ответ по карточке: коробка и срок — сразу в браузере, сам повтор — в очередь на сервер */
  function rate(d, k, ok) {
    const b = ok ? Math.min(3, boxOf(d, k) + 1) : 0; setBox(d, k, b);
    const D = lsJ(DK(), {}); (D[d] ||= {})[k] = Date.now() + (ok ? GUESS[b] : 1) * DAYMS; lsS(DK(), D);
    if (!SRV()) return; const q = lsJ(QK(), []); q.push({ deck: d, k, ok: !!ok, at: Date.now() }); lsS(QK(), q.slice(-2000)); syncSoon();
  }
  const SRV = () => !!(window.__plan && window.__plan.email && typeof window.tutorApi === "function");
  const SY = { busy: false, t: 0, last: 0 };
  function syncSoon(ms = 1500) { clearTimeout(SY.t); SY.t = setTimeout(sync, ms); }
  /** обмен с сервером: отправить очередь (и при первом входе — старый прогресс), принять состояние сервера */
  async function sync() {
    if (!SRV() || SY.busy) return; SY.busy = true; SY.last = Date.now();
    const q = lsJ(QK(), []), sent = q.slice(0, 500), body = { reviews: sent };
    if (lsJ(MK(), 0) !== 1) body.import = load();
    try {
      const r = await window.tutorApi("POST", "/api/cards/sync", body);
      const rest = lsJ(QK(), []).slice(sent.length); lsS(QK(), rest); lsS(MK(), "1");
      if (!rest.length && r && r.cards) { const B = {}, D = {}; for (const [d, ks] of Object.entries(r.cards)) for (const [k, c] of Object.entries(ks)) { (B[d] ||= {})[k] = c.box; (D[d] ||= {})[k] = c.due; } save(B); lsS(DK(), D); if (FC.view === "list") paint(false); }
      else if (rest.length) syncSoon(200);
    } catch (e) { /* нет сети — очередь остаётся, отправим позже */ }
    SY.busy = false;
  }
  window.fcSync = sync;
  document.addEventListener("plan", () => syncSoon(300));
  addEventListener("online", () => syncSoon(300));
  if (window.__plan) syncSoon(300);
  const dueToday = () => { const t = Date.now(); let n = 0; for (const d of DECKS) d.items.forEach((_, k) => { if (boxOf(d.id, k) > 0 && dueOf(d.id, k) <= t) n++; }); return n; };

  function typeset(el) {
    if (!el) return; try { if (typeof loadKX === "function") loadKX(); } catch (e) {}
    let n = 0; const go = () => { if (window.renderMathInElement) { try { renderMathInElement(el, { delimiters: [{ left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); } catch (e) {} } else if (n++ < 40) setTimeout(go, 100); };
    go();
  }
  const root = () => document.getElementById("fc");

  // ---------- экраны ----------
  function listHTML() {
    const ds = DECKS.filter((d) => FC.filter === "all" || d.ex.includes(FC.filter === "ege" ? "ЕГЭ" : "ОГЭ"));
    const tot = DECKS.reduce((s, d) => s + d.items.length, 0), lt = DECKS.reduce((s, d) => s + learned(d), 0);
    return `<section class="fc-hero"><div class="fc-hb b1"></div><div class="fc-hb b2"></div>
      <div class="fc-hcards" aria-hidden="true"><span style="--r:-12deg;--d:0s">sin²α+cos²α</span><span style="--r:8deg;--d:-2s">S = ½ab·sin γ</span><span style="--r:-4deg;--d:-4s">(xⁿ)′</span></div>
      <div class="fc-hin"><span class="fc-kick">🃏 Метод карточек</span><h2>Повтори формулы и теоремы — за 5 минут в день</h2>
      <p>Выбери колоду и уровень: на каждую формулу — несколько карточек, найди верную. На среднем и сложном уровнях неверные варианты почти не отличить от правильного — так и запоминается.</p>
      <div class="fc-tot"><div><b>${lt}</b><span>из ${tot} карточек выучено${(() => { const n = dueToday(); return n ? ` · пора повторить: ${n}` : ""; })()}</span></div><div class="fc-bar"><i style="width:${tot ? Math.round((lt / tot) * 100) : 0}%"></i></div></div></div></section>
      <div class="fc-filt" role="group" aria-label="Экзамен">${[["all", "Все"], ["ege", "ЕГЭ"], ["oge", "ОГЭ"]].map(([k, n]) => `<button class="${FC.filter === k ? "on" : ""}" onclick="fcFilter('${k}')">${n}</button>`).join("")}</div>
      <div class="fc-lvl"><span class="fc-lvt">Сложность</span><div class="fc-lvb" role="group" aria-label="Сложность">${LV.map(([k, n]) => `<button class="${FC.level === k ? "on" : ""}" onclick="fcLevel('${k}')">${n}</button>`).join("")}</div><span class="fc-lvd" id="fcLvd">${E((LV.find((l) => l[0] === FC.level) || LV[1])[2])}</span></div>
      <div class="fc-decks">${ds.map((d, i) => { const l = learned(d), p = Math.round((l / d.items.length) * 100);
        return `<div class="fc-deck" style="--i:${i};--g:${d.g}"><div class="fc-dt"><span class="fc-di">${E(d.ic)}</span><div><b>${E(d.t)}</b><span class="fc-ex">${E(d.ex)} · ${d.items.length} карточ${d.items.length % 10 === 1 && d.items.length !== 11 ? "ка" : [2, 3, 4].includes(d.items.length % 10) && ![12, 13, 14].includes(d.items.length) ? "ки" : "ек"}</span></div>
          <svg class="fc-ring" viewBox="0 0 42 42" aria-label="Выучено ${p}%"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--acl)" stroke-width="4"/><circle cx="21" cy="21" r="15.9155" fill="none" stroke="url(#fcg)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${p} ${100 - p}" transform="rotate(-90 21 21)"/><text x="21" y="25" text-anchor="middle">${p}%</text></svg></div>
          <div class="fc-stack" aria-hidden="true"><span></span><span></span><span>${M([...d.items].sort((a, b) => a[0].length - b[0].length)[0][0])}</span></div>
          <div class="fc-da"><button class="pri" onclick="fcStart('${d.id}','quiz')">▶ Проверить</button><button class="fc-learn" onclick="fcStart('${d.id}','learn')">📖 Учить</button></div></div>`; }).join("")}</div>
      <svg width="0" height="0" style="position:absolute"><defs><linearGradient id="fcg" x1="0" x2="1"><stop offset="0" stop-color="#6A4CF0"/><stop offset="1" stop-color="#22A6D8"/></linearGradient></defs></svg>`;
  }
  function head() {
    const d = FC.deck, n = FC.q.length, p = Math.round((FC.i / n) * 100);
    return `<div class="fc-top"><button class="fc-back" onclick="fcExit()" aria-label="К колодам">←</button><div class="fc-tt"><b>${E(d.t)}</b><span>${FC.mode === "quiz" ? (FC.rev ? "По формуле — найди, что это" : "Найди верную карточку") : "Учить: переверни карточку"}</span></div>
      ${FC.mode === "quiz" ? `<span class="fc-lvc ${FC.level}" title="Уровень сложности">${lvName(FC.level)}</span><div class="fc-streak${FC.streak >= 3 ? " hot" : ""}" title="Верно подряд">🔥 <b>${FC.streak}</b></div>` : ""}</div>
      <div class="fc-prog"><i style="width:${p}%"></i></div><div class="fc-cnt">${Math.min(FC.i + 1, n)} / ${n}</div>`;
  }
  function quizHTML() {
    const d = FC.deck, k = FC.q[FC.i], it = d.items[k], ask = FC.rev ? it[1] : it[0], right = FC.rev ? it[0] : it[1];
    const opts = options(d, k, right, FC.rev);
    FC.opts = opts; FC.right = right;
    return `${head()}<div class="fc-ask" id="fcAsk"><span class="fc-al">${FC.rev ? "Что это за формула?" : "Чему равно / что верно?"}</span><div class="fc-aq">${M(ask)}</div></div>
      <div class="fc-opts${opts.length > 4 ? " six" : ""}" role="group" aria-label="Варианты">${opts.map((o, j) => `<button class="fc-o" style="--i:${j}" data-j="${j}" onclick="fcPick(${j})"><span class="fc-k">${j + 1}</span><span class="fc-ot">${M(o)}</span></button>`).join("")}</div>
      <div class="fc-foot"><label class="fc-rev"><input type="checkbox" ${FC.rev ? "checked" : ""} onchange="fcRev(this.checked)"> Наоборот: по формуле найти название</label><div class="fc-lvb sm" role="group" aria-label="Сложность">${LV.map(([kk, n]) => `<button class="${FC.level === kk ? "on" : ""}" onclick="fcLevel('${kk}')">${n}</button>`).join("")}</div><span class="mut">Клавиши 1–${opts.length}</span></div>`;
  }
  // вид ответа: число — к числу, формула с буквами — к формуле, текст — к тексту
  const kind = (x) => (/[а-яё]{4,}/i.test(x.replace(/\$[^$]*\$/g, "")) ? "t" : /\\(alpha|beta)|[a-zA-Z]{1}(?![a-z])/.test(x.replace(/\\(dfrac|sqrt|pi|frac|operatorname|left|right|cdot|ln|log|lg|sin|cos|tg|arc\w*)/g, "")) ? "s" : "n");
  /** варианты ответа по уровню: easy — из колоды; mid — 2 похожие формулы + 1 ловушка (или из колоды); hard — 6 штук: 3 ловушки + похожие + из колоды */
  function options(d, k, right, rev) {
    const pool = shuffle([...new Set(d.items.map((x, j) => (j === k ? null : rev ? x[0] : x[1])).filter((x) => x && x !== right))]);
    const kr = kind(right), other = pool.filter((x) => kind(x) !== kr);
    // на среднем и сложном уровне из колоды берём ответы, близкие по длине к верному, — чтобы не выделялись
    const same = FC.level === "easy" ? pool.filter((x) => kind(x) === kr) : pool.filter((x) => kind(x) === kr).sort((x, y) => (/=/.test(x) !== /=/.test(right)) - (/=/.test(y) !== /=/.test(right)) || Math.abs(x.length - right.length) - Math.abs(y.length - right.length));
    const n = FC.level === "hard" ? 6 : 4;
    let wrong;
    if (FC.level === "easy" || rev) wrong = [...same, ...other];
    else {
      const traps = shuffle((window.FC_TRAPS || {})[d.items[k][0]] || []), muts = mutate(right);
      wrong = FC.level === "hard" ? [...traps, ...muts, ...same, ...other] : [...muts.slice(0, 2), ...traps.slice(0, 1), ...muts.slice(2), ...traps.slice(1), ...same, ...other];
    }
    const u = []; for (const w of wrong) if (w !== right && !u.includes(w)) u.push(w);
    return shuffle([right, ...u.slice(0, n - 1)]);
  }
  window.FC_options = options; window.FC_state = FC; // для тестов
  function learnHTML() {
    const d = FC.deck, k = FC.q[FC.i], it = d.items[k], b = boxOf(d.id, k);
    return `${head()}<div class="fc-card${FC.flip ? " on" : ""}" id="fcCard" onclick="fcFlip()" tabindex="0" role="button" aria-label="Перевернуть карточку">
      <div class="fc-in"><div class="fc-f"><span class="fc-al">Вспомни</span><div class="fc-aq">${M(it[0])}</div><span class="fc-hint">нажми, чтобы перевернуть</span></div>
      <div class="fc-b"><span class="fc-al">${M(it[0])}</span><div class="fc-aq">${M(it[1])}</div><span class="fc-lv">${["новая", "видел(а) раз", "почти выучена", "выучена"][b]}</span></div></div></div>
      <div class="fc-la"><button class="fc-no" onclick="fcKnow(0)"${FC.locked ? " disabled" : ""}>↺ Повторить</button><button class="fc-yes" onclick="fcKnow(1)"${FC.locked ? " disabled" : ""}>Знаю ✓</button></div><div class="fc-lh mut">Переверни карточку (клик, пробел) и отметь: «Знаю» — карточка уйдёт в выученные, «Повторить» — вернётся позже.</div>`;
  }
  function doneHTML() {
    const n = FC.q.length, d = FC.deck;
    if (FC.mode === "learn") return `${head()}<div class="fc-res"><div class="fc-big">🎉</div><h3>Колода пройдена!</h3><p class="mut">«Знаю» — <b>${FC.score}</b>, «Повторить» — <b>${FC.wrong.length}</b>. Выучено (отмечено «Знаю» два раза подряд): <b>${learned(d)}</b> из ${d.items.length}. Карточки с «Повторить» в следующий раз покажутся первыми.</p>
      <div class="fc-ra"><button class="pri" onclick="fcStart('${d.id}','learn')">Ещё раз</button><button onclick="fcStart('${d.id}','quiz')">Проверить себя</button><button onclick="fcExit()">К колодам</button></div></div>`;
    const p = Math.round((FC.score / n) * 100), msg = p === 100 ? "Идеально! Все карточки верно" : p >= 80 ? "Отлично! Почти всё помнишь" : p >= 50 ? "Неплохо — повтори ошибки" : "Стоит повторить эту тему";
    return `${head()}<div class="fc-res">${p >= 80 && !RM() ? `<div class="fc-conf" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.12}s;--c:${(window.fxPal ? fxPal() : ["#6A4CF0", "#22A6D8", "#7CFFB2", "#FF8AD8", "#FFC857"])[i % 5]}"></i>`).join("")}</div>` : ""}
      <svg class="fc-rr" viewBox="0 0 120 120" aria-label="Результат ${p}%"><circle cx="60" cy="60" r="50" fill="none" stroke="var(--acl)" stroke-width="10"/><circle class="fc-rc" cx="60" cy="60" r="50" fill="none" stroke="url(#fcg2)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(p / 100) * 314.16} 314.16" transform="rotate(-90 60 60)"/><text x="60" y="58" text-anchor="middle" class="fc-rp">${p}%</text><text x="60" y="78" text-anchor="middle" class="fc-rs">${FC.score} из ${n}</text>
      <defs><linearGradient id="fcg2" x1="0" x2="1"><stop offset="0" stop-color="#6A4CF0"/><stop offset="1" stop-color="#22A6D8"/></linearGradient></defs></svg>
      <h3>${msg}</h3><p class="mut">Уровень: ${lvName(FC.level)} · лучшая серия: 🔥 ${FC.best} подряд.${FC.level !== "hard" && p >= 80 ? " Попробуй уровень посложнее!" : ""}</p>
      ${FC.wrong.length ? `<div class="fc-wl"><b>Ошибки — запомни:</b>${FC.wrong.map((k) => `<div class="fc-w"><span>${M(d.items[k][0])}</span><span>=</span><span>${M(d.items[k][1])}</span></div>`).join("")}</div>` : ""}
      <div class="fc-ra">${FC.wrong.length ? `<button class="pri" onclick="fcRetry()">Повторить ошибки (${FC.wrong.length})</button>` : ""}<button class="${FC.wrong.length ? "" : "pri"}" onclick="fcStart('${d.id}','quiz')">Ещё раз</button><button onclick="fcExit()">К колодам</button></div></div>`;
  }
  function paint(anim) {
    const el = root(); if (!el) return;
    el.innerHTML = FC.view === "list" ? listHTML() : FC.i >= FC.q.length ? doneHTML() : FC.mode === "quiz" ? quizHTML() : learnHTML();
    if (anim && !RM()) { el.classList.remove("fc-in-anim"); void el.offsetWidth; el.classList.add("fc-in-anim"); }
    typeset(el);
  }
  window.vCards = function () { setTimeout(() => typeset(root()), 0); if (Date.now() - SY.last > 60e3) syncSoon(50); return `<div id="fc" class="fc">${FC.view === "list" ? listHTML() : FC.i >= FC.q.length ? doneHTML() : FC.mode === "quiz" ? quizHTML() : learnHTML()}</div>`; };

  // порядок: сначала невыученные и «повторить»
  // v146: сначала те, что пора повторить по FSRS (и новые), среди них — менее выученные; остальные — по сроку
  function order(d, all) { const t = Date.now(), ks = d.items.map((_, k) => k), late = (k) => (dueOf(d.id, k) > t ? 1 : 0);
    const S = shuffle(ks).sort((a, b) => late(a) - late(b) || boxOf(d.id, a) - boxOf(d.id, b) || dueOf(d.id, a) - dueOf(d.id, b)); return all ? S : S.slice(0, Math.min(10, S.length)); }
  window.fcFilter = (k) => { FC.filter = k; paint(false); };
  window.fcStart = (id, mode) => { const d = DECKS.find((x) => x.id === id); if (!d) return; stop(); if (Date.now() - SY.last > 30e3) syncSoon(0); Object.assign(FC, { view: "play", deck: d, mode, q: order(d, mode === "learn"), i: 0, score: 0, streak: 0, best: 0, wrong: [], locked: false, flip: false }); paint(true); scrollTo({ top: 0, behavior: RM() ? "auto" : "smooth" }); if (window.trackUse) trackUse("cards"); };
  // один отложенный шаг на всё приложение: новый отменяет старый, выход из колоды/смена уровня отменяют всё —
  // иначе быстрые нажатия накапливали таймеры, и карточки «сами» листались дальше
  const later = (fn, ms) => { clearTimeout(FC.timer); FC.timer = setTimeout(() => { FC.timer = 0; fn(); }, ms); };
  const stop = () => { clearTimeout(FC.timer); FC.timer = 0; FC.locked = false; };
  window.fcExit = () => { stop(); FC.view = "list"; paint(true); };
  window.fcRev = (v) => { FC.rev = !!v; paint(false); };
  // смена уровня: в списке колод — просто запоминаем; во время игры — колода начинается заново с новым порядком карточек
  // (первой идёт другая карточка, варианты ответов строятся заново под новый уровень)
  window.fcLevel = (k) => { if (FC.locked || !LV.some((l) => l[0] === k) || k === FC.level) return; FC.level = k; try { localStorage.setItem("tj_cards_lvl", k); } catch (e) {}
    if (FC.view === "play" && FC.mode === "quiz" && FC.deck) { const cur = FC.q[FC.i]; let q = order(FC.deck, false); if (FC.deck.items.length > 1 && q[0] === cur) { for (let n = 0; n < 20 && q[0] === cur; n++) q = order(FC.deck, false); if (q[0] === cur) q.push(q.shift()); }
      stop(); Object.assign(FC, { q, i: 0, score: 0, streak: 0, best: 0, wrong: [], locked: false }); paint(true); fcToast(`${lvName(k)} — колода начата заново`); return; }
    paint(false); };
  function fcToast(msg) { const el = root(); if (!el) return; const t = document.createElement("div"); t.className = "fc-toast"; t.textContent = msg; el.appendChild(t); setTimeout(() => t.classList.add("on"), 10); setTimeout(() => { t.classList.remove("on"); setTimeout(() => t.remove(), 400); }, 2200); }
  window.fcRetry = () => { stop(); Object.assign(FC, { q: shuffle(FC.wrong), i: 0, score: 0, streak: 0, best: 0, wrong: [], locked: false }); paint(true); };
  window.fcPick = (j) => {
    if (FC.locked || FC.view !== "play" || FC.mode !== "quiz") return; FC.locked = true;
    const k = FC.q[FC.i], ok = FC.opts[j] === FC.right, btns = [...document.querySelectorAll(".fc-o")];
    btns.forEach((b, t) => { b.disabled = true; if (FC.opts[t] === FC.right) b.classList.add("ok"); else if (t === j) b.classList.add("bad"); else b.classList.add("dim"); });
    if (ok) { FC.score++; FC.streak++; FC.best = Math.max(FC.best, FC.streak); rate(FC.deck.id, k, true); if (window.fxWin) fxWin(btns[j], false, true); }
    else { FC.streak = 0; FC.wrong.push(k); rate(FC.deck.id, k, false); }
    const st = document.querySelector(".fc-streak"); if (st) { st.querySelector("b").textContent = FC.streak; st.classList.toggle("hot", FC.streak >= 3); st.classList.remove("pop"); void st.offsetWidth; if (ok) st.classList.add("pop"); }
    const ask = document.getElementById("fcAsk"); if (ask) ask.classList.add(ok ? "good" : "miss");
    later(() => { FC.i++; FC.locked = false; paint(true); }, ok ? 850 : 1700);
  };
  const doFlip = () => { FC.flip = !FC.flip; const c = document.getElementById("fcCard"); if (c) c.classList.toggle("on", FC.flip); const h = document.querySelector(".fc-hint"); if (h) h.textContent = FC.flip ? "нажми ещё раз, чтобы вернуть" : "нажми, чтобы перевернуть"; };
  window.fcFlip = () => { if (FC.mode !== "learn" || FC.view !== "play" || FC.locked) return; doFlip(); };
  // «Знаю» / «Повторить»: пока карточка переворачивается или появляется следующая, нажатия игнорируются
  const advance = (yes) => { const k = FC.q[FC.i]; rate(FC.deck.id, k, !!yes); if (yes) FC.score++; else { FC.wrong.push(k); FC.q.push(k); } FC.i++; FC.flip = false; if (FC.q.length > FC.deck.items.length * 3) FC.q.length = FC.i;
    if (FC.i < FC.q.length) { FC.locked = true; paint(true); later(() => { FC.locked = false; btns(false); }, LEARN_PAUSE); } else { FC.locked = false; paint(true); } };
  const LEARN_PAUSE = 1000; // пауза неактивности кнопок «Знаю»/«Повторить» после каждой карточки
  const btns = (off) => document.querySelectorAll(".fc-la button").forEach((b) => { b.disabled = off; });
  window.fcKnow = (yes) => { if (FC.mode !== "learn" || FC.view !== "play" || FC.locked || FC.i >= FC.q.length) return;
    if (!FC.flip) { FC.locked = true; btns(true); doFlip(); later(() => advance(yes), 750); return; } advance(yes); };
  document.addEventListener("keydown", (e) => {
    if (typeof tab === "undefined" || tab !== "cards" || FC.view !== "play" || /input|textarea|select/i.test((e.target && e.target.tagName) || "")) return;
    if (FC.mode === "quiz" && /^[1-6]$/.test(e.key) && +e.key <= (FC.opts || []).length) { e.preventDefault(); fcPick(+e.key - 1); }
    else if (FC.mode === "learn" && (e.key === " " || e.key === "Enter")) { e.preventDefault(); FC.flip ? fcKnow(1) : fcFlip(); }
    else if (FC.mode === "learn" && FC.flip && e.key === "Backspace") { e.preventDefault(); fcKnow(0); }
  });

  const css = `
  .fc{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;max-width:1080px}
  .fc.fc-in-anim>*{animation:fcUp .55s cubic-bezier(.22,1,.36,1) both}
  .fc.fc-in-anim>*:nth-child(2){animation-delay:.04s}.fc.fc-in-anim>*:nth-child(3){animation-delay:.08s}.fc.fc-in-anim>*:nth-child(4){animation-delay:.12s}.fc.fc-in-anim>*:nth-child(5){animation-delay:.16s}
  .fc-hero{position:relative;overflow:hidden;isolation:isolate;border-radius:26px;padding:30px 28px;color:#fff;background:linear-gradient(120deg,#4630CF,#5A46DE,#2F6BEA,#22A6D8,#4630CF);background-size:300% 300%;animation:shGrad 16s ease-in-out infinite;box-shadow:0 18px 44px rgba(60,40,190,.3)}
  .fc-hb{position:absolute;border-radius:50%;filter:blur(40px);opacity:.5;z-index:-1;animation:shBlob 18s ease-in-out infinite}.fc-hb.b1{width:240px;height:240px;background:#9B7BFF;top:-80px;right:-30px}.fc-hb.b2{width:200px;height:200px;background:#3FB7FF;bottom:-100px;left:20%;animation-delay:-7s}
  .fc-hcards{position:absolute;right:28px;top:50%;width:250px;height:150px;transform:translateY(-50%);z-index:-1}
  .fc-hcards span{position:absolute;inset:0;display:grid;place-items:center;border-radius:18px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);font:600 20px/1 "Times New Roman",serif;transform:rotate(var(--r));animation:fcFloat 6s ease-in-out infinite alternate;animation-delay:var(--d);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
  .fc-hcards span:nth-child(2){left:30px;top:20px}.fc-hcards span:nth-child(3){left:-30px;top:-10px;background:rgba(255,255,255,.22)}
  .fc-hin{max-width:560px}
  .fc-kick{display:inline-flex;gap:6px;align-items:center;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.28);border-radius:999px;padding:5px 12px;font-size:13px;font-weight:600}
  .fc-hero h2{font:600 clamp(22px,3.6vw,30px)/1.2 var(--f-dis,Unbounded,sans-serif);margin:12px 0 8px}
  .fc-hero p{margin:0 0 16px;opacity:.9}
  .fc-tot{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.fc-tot b{font:600 24px/1 var(--f-dis,Unbounded,sans-serif);margin-right:6px}.fc-tot span{opacity:.85;font-size:14px}
  .fc-bar{flex:1;min-width:160px;height:10px;border-radius:99px;background:rgba(255,255,255,.22);overflow:hidden}.fc-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#7CFFB2,#5FD3FF);transition:width .8s cubic-bezier(.2,.8,.2,1)}
  .fc-filt{display:inline-flex;justify-self:start;background:var(--acl);border-radius:14px;padding:4px;gap:2px}
  .fc-filt button{border:0;background:transparent;color:var(--ac);font-weight:600;padding:8px 16px;border-radius:11px}
  .fc-filt button.on{background:var(--card);box-shadow:0 2px 10px rgba(58,48,170,.16)}
  .fc{position:relative}
  .fc-toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,16px);opacity:0;background:var(--tx);color:var(--card);padding:10px 16px;border-radius:14px;font-size:14px;font-weight:600;box-shadow:0 12px 30px rgba(0,0,0,.25);transition:opacity .3s,transform .3s;z-index:50;pointer-events:none}
  .fc-toast.on{opacity:1;transform:translate(-50%,0)}
  .fc-lvl{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px;border-radius:18px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);animation:fcUp .5s .1s cubic-bezier(.2,.8,.2,1) both}
  .fc-lvt{font-weight:650;font-size:14px}
  .fc-lvb{display:inline-flex;background:var(--acl);border-radius:14px;padding:4px;gap:2px}
  .fc .fc-lvb button{border:0;background:transparent;color:var(--ac);font-weight:600;padding:8px 14px;border-radius:11px;box-shadow:none;transition:background .25s,transform .2s,box-shadow .25s}
  .fc .fc-lvb button:hover{transform:translateY(-1px)}
  .fc .fc-lvb button.on{background:var(--card);color:var(--tx);box-shadow:0 2px 10px rgba(58,48,170,.16)}
  .fc .fc-lvb.sm button{padding:5px 10px;font-size:13px}
  .fc-lvd{flex:1;min-width:220px;font-size:13px;color:var(--mut)}
  .fc-lvc{font-size:13px;padding:7px 11px;border-radius:12px;font-weight:600;white-space:nowrap;color:#fff;background:linear-gradient(120deg,#FFC857,#FF8A3D);box-shadow:0 6px 16px rgba(255,150,60,.3)}
  .fc-lvc.easy{background:linear-gradient(120deg,#1FAE6E,#22A6D8);box-shadow:0 6px 16px rgba(31,174,110,.28)}
  .fc-lvc.hard{background:linear-gradient(120deg,#FF8A3D,#FF4D6D);box-shadow:0 6px 16px rgba(255,90,80,.32)}
  .fc-decks{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:14px}
  .fc-deck{position:relative;display:flex;flex-direction:column;gap:12px;padding:18px;border-radius:22px;border:1.5px solid transparent;background:linear-gradient(var(--card),var(--card)) padding-box,linear-gradient(var(--bd),var(--bd)) border-box;box-shadow:var(--sh);animation:fcUp .55s calc(var(--i) * 60ms + .05s) cubic-bezier(.2,.8,.2,1) both;transition:transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .25s}
  .fc-deck:hover{transform:translateY(-4px);box-shadow:0 16px 34px rgba(58,48,170,.18);background:linear-gradient(var(--card),var(--card)) padding-box,conic-gradient(from var(--sha,0deg),#6A4CF0,#2F6BEA,#22A6D8,#C24CD8,#6A4CF0) border-box;animation:fcUp .55s calc(var(--i) * 60ms + .05s) cubic-bezier(.2,.8,.2,1) both,shSpin 3s linear infinite}
  .fc-dt{display:flex;align-items:center;gap:12px}.fc-dt>div{flex:1;min-width:0}.fc-dt b{display:block;font-size:16px}
  .fc-ex{font-size:12.5px;color:var(--mut)}
  .fc-di{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;color:#fff;background:var(--g);font:600 17px/1 "Times New Roman",serif;box-shadow:0 8px 18px rgba(70,48,207,.28);flex:none;transition:transform .3s}
  .fc-deck:hover .fc-di{transform:rotate(-8deg) scale(1.06)}
  .fc-ring{width:44px;height:44px;flex:none}.fc-ring text{font:700 10px "Golos Text",sans-serif;fill:var(--tx)}
  .fc-stack{position:relative;height:74px;margin:2px 4px}
  .fc-stack span{position:absolute;inset:0;border-radius:14px;border:1px solid var(--bd);background:var(--card);box-shadow:0 6px 16px rgba(58,48,170,.08);transition:transform .6s cubic-bezier(.22,1,.36,1),box-shadow .6s}
  .fc-stack span:nth-child(1){transform:translateY(6px) scale(.95)}.fc-stack span:nth-child(2){transform:translateY(3px) scale(.975)}
  .fc-stack span:nth-child(3){display:grid;place-items:center;padding:6px 12px;text-align:center;font-size:15px;overflow:hidden;background:linear-gradient(180deg,var(--card),color-mix(in srgb,var(--acl) 60%,var(--card)))}
  /* наведение: стопка «рассыпается» вверх — задние карточки выезжают веером, передняя чуть приподнимается */
  .fc-deck:hover .fc-stack span:nth-child(1){transform:translateY(-18px) rotate(-4deg) scale(.95);transition-delay:.06s;box-shadow:0 10px 22px rgba(58,48,170,.12)}.fc-deck:hover .fc-stack span:nth-child(2){transform:translateY(-10px) rotate(2.5deg) scale(.975);transition-delay:.03s;box-shadow:0 10px 22px rgba(58,48,170,.12)}.fc-deck:hover .fc-stack span:nth-child(3){transform:translateY(-2px);box-shadow:0 12px 26px rgba(58,48,170,.14)}
  .fc-da{display:flex;gap:8px}.fc-da button{flex:1;justify-content:center}
  .fc-top{display:flex;align-items:center;gap:12px}
  .fc-back{width:42px;height:42px;padding:0;border-radius:12px;font-size:18px;flex:none}
  .fc-tt{flex:1;min-width:0}.fc-tt b{display:block;font-size:17px}.fc-tt span{font-size:13px;color:var(--mut)}
  .fc-streak{font-size:15px;padding:7px 12px;border-radius:12px;background:var(--acl);color:var(--ac);transition:background .3s,color .3s}
  .fc-streak.hot{background:linear-gradient(120deg,#FF8A3D,#FF4D6D);color:#fff;box-shadow:0 8px 20px rgba(255,90,80,.35)}
  .fc-streak.pop{animation:fcPop .45s cubic-bezier(.3,1.6,.5,1)}
  .fc-prog{height:8px;border-radius:99px;background:var(--acl);overflow:hidden}.fc-prog i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#6A4CF0,#22A6D8);transition:width .5s cubic-bezier(.2,.8,.2,1)}
  .fc-cnt{font-size:12.5px;color:var(--mut);text-align:right;margin-top:-10px}
  .fc-ask{position:relative;border-radius:24px;padding:26px 24px;text-align:center;color:#fff;background:linear-gradient(135deg,#5A46DE,#2F6BEA);box-shadow:0 18px 40px rgba(60,40,190,.28);transition:transform .3s,box-shadow .3s}
  .fc-ask.good{animation:fcGood .6s ease}.fc-ask.miss{animation:fcShake .45s ease}
  .fc-al{display:block;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.75;margin-bottom:10px}
  .fc-aq{font-size:clamp(20px,3.2vw,28px);line-height:1.35}
  .fc-opts{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .fc-opts{animation:fcUp .4s cubic-bezier(.2,.8,.2,1) both}
  .fc-opts.six{grid-template-columns:repeat(3,1fr)}.fc-opts.six .fc-o{min-height:76px;font-size:17px;padding:12px 14px}
  @media (max-width:900px){.fc-opts.six{grid-template-columns:1fr 1fr}}
  .fc-o{position:relative;display:flex;align-items:center;gap:12px;text-align:left;min-height:84px;padding:14px 16px;border-radius:18px;font-size:18px;color:var(--tx);border:1.5px solid var(--bd);background:var(--card);box-shadow:var(--sh);opacity:1;transition:transform .2s,border-color .25s,background .25s,box-shadow .25s,opacity .3s}
  .fc-o:active:not(:disabled){transform:scale(.985)}
  .fc-o:hover:not(:disabled){transform:translateY(-3px);border-color:var(--ac);box-shadow:0 14px 30px rgba(58,48,170,.18)}
  .fc-k{width:28px;height:28px;border-radius:9px;display:grid;place-items:center;font:700 13px "Golos Text",sans-serif;background:var(--acl);color:var(--ac);flex:none;transition:background .25s,color .25s}
  .fc-ot{flex:1;min-width:0;overflow-wrap:anywhere}
  .fc .fc-o{white-space:normal}
  .fc .fc-o:disabled{opacity:1;cursor:default}
  .fc .fc-o.ok{border-color:#1FAE6E;background:color-mix(in srgb,#1FAE6E 14%,var(--card));box-shadow:0 0 0 3px color-mix(in srgb,#1FAE6E 25%,transparent),0 14px 30px rgba(31,174,110,.2);animation:fcGood .6s ease}
  .fc .fc-o.ok .fc-k{background:#1FAE6E;color:#fff}
  .fc .fc-o.bad{border-color:#E5484D;background:color-mix(in srgb,#E5484D 12%,var(--card));animation:fcShake .45s ease}
  .fc .fc-o.bad .fc-k{background:#E5484D;color:#fff}
  .fc .fc-o.dim{opacity:.55;box-shadow:none}
  .fc-foot{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;font-size:14px}
  .fc .fc-rev{display:inline-flex;gap:8px;align-items:center;cursor:pointer;margin:0;font-weight:500;font-size:14px}.fc .fc-rev input{width:auto;margin:0}
  .fc-card{perspective:1200px;height:clamp(240px,40vh,320px);cursor:pointer;outline:none}
  .fc-in{position:relative;width:100%;height:100%;transform-style:preserve-3d;transition:transform .75s cubic-bezier(.22,1,.36,1)}
  .fc-card.on .fc-in{transform:rotateX(180deg)}
  .fc-f,.fc-b{position:absolute;inset:0;border-radius:26px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:24px;-webkit-backface-visibility:hidden;backface-visibility:hidden;box-shadow:0 22px 50px rgba(60,40,190,.22)}
  .fc-f{background:linear-gradient(135deg,#5A46DE,#2F6BEA);color:#fff}
  .fc-b{background:var(--card);color:var(--tx);border:2px solid transparent;background:linear-gradient(var(--card),var(--card)) padding-box,conic-gradient(from var(--sha,0deg),#6A4CF0,#2F6BEA,#22A6D8,#7CFFB2,#6A4CF0) border-box;transform:rotateX(180deg);animation:shSpin 5s linear infinite}
  .fc-b .fc-al{color:var(--mut);text-transform:none;letter-spacing:0;font-size:15px;font-weight:600}
  .fc-hint{margin-top:16px;font-size:13px;opacity:.75;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:4px 12px}
  .fc-lv{margin-top:14px;font-size:12.5px;color:var(--mut)}
  .fc-card:focus-visible .fc-in{box-shadow:0 0 0 3px var(--ac)}
  .fc-la{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .fc-la button{min-height:52px;font-size:16px;border-radius:16px;justify-content:center;transition:transform .2s,opacity .3s}
  .fc-la button:hover:not(:disabled){transform:translateY(-2px)}.fc-la button:active:not(:disabled){transform:scale(.98)}
  .fc .fc-la button:disabled{opacity:.45;cursor:default;box-shadow:none;filter:saturate(.6)}
  .fc-lh{font-size:13px;text-align:center;margin-top:-4px}
  .fc-yes{background:linear-gradient(120deg,#1FAE6E,#22A6D8);color:#fff;border:0;font-weight:650;box-shadow:0 10px 24px rgba(31,174,110,.28)}
  .fc-no{background:var(--card);color:var(--tx);border:1.5px solid var(--bd);font-weight:600}.fc-no:hover{border-color:var(--ac);color:var(--ac)}
  .fc-learn{border-color:color-mix(in srgb,var(--ac) 45%,var(--bd));color:var(--ac);font-weight:600;background:var(--acl)}.fc-learn:hover{background:var(--card)}
  .fc-res{position:relative;text-align:center;padding:26px 18px;border-radius:24px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);overflow:hidden}
  .fc-res h3{font:600 22px/1.3 var(--f-dis,Unbounded,sans-serif);margin:10px 0 6px}
  .fc-big{font-size:56px;animation:fcPop .7s cubic-bezier(.3,1.6,.5,1)}
  .fc-rr{width:150px;height:150px}.fc-rc{animation:fcRing 1.1s cubic-bezier(.2,.8,.2,1) both}
  .fc-rp{font:700 26px "Golos Text",sans-serif;fill:var(--tx)}.fc-rs{font:500 12px "Golos Text",sans-serif;fill:var(--mut)}
  .fc-wl{text-align:left;max-width:560px;margin:16px auto 0;display:grid;gap:8px}
  .fc-w{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;padding:10px 14px;border-radius:14px;background:var(--bg);border:1px solid var(--bd);font-size:15px}
  .fc-ra{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:18px}
  .fc-conf{position:absolute;inset:0;pointer-events:none}
  .fc-conf i{position:absolute;left:var(--x);top:-12px;width:8px;height:14px;border-radius:2px;background:var(--c);animation:fcFall 1.8s var(--d) cubic-bezier(.2,.6,.4,1) both}
  @keyframes fcUp{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
  @keyframes fcCard{from{opacity:0;transform:translateY(18px) rotateX(18deg) scale(.96)}to{opacity:1;transform:none}}
  @keyframes fcGood{0%{transform:scale(1)}40%{transform:scale(1.04)}100%{transform:scale(1)}}
  @keyframes fcShake{0%,100%{transform:translateY(0)}30%{transform:translateY(6px)}65%{transform:translateY(-3px)}}
  @keyframes fcPop{0%{transform:scale(.6)}60%{transform:scale(1.18)}100%{transform:scale(1)}}
  @keyframes fcFloat{from{translate:0 -6px}to{translate:0 8px}}
  @keyframes fcBlink{0%,100%{opacity:.4}50%{opacity:.85}}
  @keyframes fcRing{from{stroke-dasharray:0 314.16}}
  @keyframes fcFall{0%{transform:translateY(0) rotate(0);opacity:1}100%{transform:translateY(420px) rotate(540deg);opacity:0}}
  @media (hover:none){.fc-foot .mut{display:none}}
  @media (max-width:640px){.fc-opts,.fc-opts.six{grid-template-columns:1fr}.fc-o{min-height:64px;font-size:17px}.fc-foot .fc-lvb{order:2;width:100%;justify-content:center}.fc-hcards{display:none}.fc-hero{padding:24px 20px}.fc-w{grid-template-columns:1fr;gap:2px}.fc-w span:nth-child(2){display:none}}
  @media (prefers-reduced-motion:reduce){.fc *,.fc *::before{animation:none!important;transition:none!important}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
