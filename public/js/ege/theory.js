/* Справочник ЕГЭ профиль: формулы и теоремы автора, оформление и чертежи — для вкладки «ЕГЭ». */
(function () {
  "use strict";
  const T = String.raw;
  // плитка: h — заголовок, fig — чертёж, f — формулы (нумерованные, если n), t — текст (с $формулами$), ex — примеры
  const t = (h, o = {}) => ({ h, ...o });
  const SEC = [
    { id: "trig", t: "Тригонометрия", ic: "∿", g: "alg", n: [6, 7, 13], items: [
      t("Тригонометрическая окружность", { fig: "unit", w: 2 }),
      t("Тригонометрические формулы", { n: 1, f: [T`\sin^2\alpha + \cos^2\alpha = 1`, T`1 + \operatorname{tg}^2\alpha = \frac{1}{\cos^2\alpha}`, T`1 + \operatorname{ctg}^2\alpha = \frac{1}{\sin^2\alpha}`, T`\operatorname{tg}\alpha \cdot \operatorname{ctg}\alpha = 1`] }),
      t("Формулы двойного угла", { n: 1, f: [T`\sin 2\alpha = 2\sin\alpha \cdot \cos\alpha`, T`\cos 2\alpha = \cos^2\alpha - \sin^2\alpha`, T`\cos 2\alpha = 2\cos^2\alpha - 1`, T`\cos 2\alpha = 1 - 2\sin^2\alpha`] }),
      t("Синус, косинус, тангенс и котангенс", { w: 3, cols: 3, f: [T`\sin\alpha = \frac{\text{противолежащий катет}}{\text{гипотенуза}}`, T`\cos\alpha = \frac{\text{прилежащий катет}}{\text{гипотенуза}}`, T`\operatorname{tg}\alpha = \frac{\sin\alpha}{\cos\alpha}`, T`\operatorname{tg}\alpha = \frac{\text{противолежащий катет}}{\text{прилежащий катет}}`, T`\operatorname{ctg}\alpha = \frac{\text{прилежащий катет}}{\text{противолежащий катет}}`, T`\operatorname{ctg}\alpha = \frac{\cos\alpha}{\sin\alpha}`] }),
      t("Формулы суммы и разности", { w: 3, n: 1, cols: 2, f: [T`\sin(\alpha + \beta) = \sin\alpha\cos\beta + \cos\alpha\sin\beta`, T`\sin(\alpha - \beta) = \sin\alpha\cos\beta - \cos\alpha\sin\beta`, T`\cos(\alpha + \beta) = \cos\alpha\cos\beta - \sin\alpha\sin\beta`, T`\cos(\alpha - \beta) = \cos\alpha\cos\beta + \sin\alpha\sin\beta`] }),
      t("Чётность", { n: 1, f: [T`\sin(-x) = -\sin x`, T`\cos(-x) = \cos x`, T`\operatorname{tg}(-x) = -\operatorname{tg} x`, T`\operatorname{ctg}(-x) = -\operatorname{ctg} x`] }),
      t("Формулы приведения", { w: 2, steps: [
        { t: T`Если в аргументе стоит $\frac{\pi}{2}$ или $\frac{3\pi}{2}$ (вертикальная ось), то функция меняется на кофункцию: синус ↔ косинус, тангенс ↔ котангенс. Если стоит $\pi$ или $2\pi$ (горизонтальная ось), то функция остаётся прежней.`, ex: [T`\sin\left(\frac{\pi}{2} - \alpha\right) = \cos\alpha`, T`\operatorname{tg}(\pi + \alpha) = \operatorname{tg}\alpha`] },
        { t: "Чтобы определить знак, нужно понять, в какой четверти находится аргумент, и смотреть на изначальную функцию, а не на изменившуюся.", ex: [T`\sin\left(\frac{3\pi}{2} + \alpha\right)`], after: "Это IV четверть, в ней синус имеет знак минус, поэтому", ex2: [T`\sin\left(\frac{3\pi}{2} + \alpha\right) = -\cos\alpha`] }] }),
    ] },
    { id: "log", t: "Логарифмы", ic: "log", g: "alg", n: [6, 7, 13, 15], items: [
      t("Определение логарифма", { t: T`Если $\log_a b = c$, то $a^c = b$` }),
      t("Основное логарифмическое тождество", { f: [T`a^{\log_a b} = b`] }),
      t("ОДЗ логарифма", { t: T`Для $\log_a b$:`, f: [T`\begin{cases} a > 0 \\ a \ne 1 \\ b > 0 \end{cases}`] }),
      t("Свойства логарифмов", { w: 3, n: 1, cols: 3, f: [T`\log_a b + \log_a c = \log_a (b \cdot c)`, T`\log_a b - \log_a c = \log_a \frac{b}{c}`, T`\log_a b^m = m \cdot \log_a b`, T`\log_{a^n} b = \frac{1}{n} \cdot \log_a b`, T`\log_a b = \frac{1}{\log_b a}`, T`\log_a b = \frac{\log_c b}{\log_c a}`] }),
    ] },
    { id: "der", t: "Таблица производных", ic: "f′", g: "alg", n: [12, 13, 15], items: [
      t("Где это нужно", { w: 3, t: "Таблица производных — для № 12: наибольшее и наименьшее значение функции, точки максимума и минимума (функция задана формулой). В № 8 производную по формуле не считают — там работа с графиком функции, производной или первообразной (см. раздел «Производная и первообразная по графику»)." }),
      t("Таблица производных и правила", { w: 3, n: 1, cols: 4, f: [T`C' = 0`, T`x' = 1`, T`(Cx)' = C`, T`(x^n)' = n \cdot x^{n-1}`, T`(\sqrt{x})' = \frac{1}{2\sqrt{x}}`, T`(U \cdot V)' = U'V + UV'`, T`\left(\frac{U}{V}\right)' = \frac{U'V - UV'}{V^2}`, T`\big(U(V)\big)' = U'(V) \cdot V'`,
        T`(\sin x)' = \cos x`, T`(\cos x)' = -\sin x`, T`(\operatorname{tg} x)' = \frac{1}{\cos^2 x}`, T`(\operatorname{ctg} x)' = -\frac{1}{\sin^2 x}`, T`(e^x)' = e^x`, T`(a^x)' = a^x \cdot \ln a`, T`(\ln x)' = \frac{1}{x}`, T`(\log_a x)' = \frac{1}{x \cdot \ln a}`] }),
    ] },
    { id: "pow", t: "Степени и корни", ic: "xⁿ", g: "alg", n: [6, 7], items: [
      t("Степени", { w: 3, n: 1, cols: 4, f: [T`a^n \cdot a^m = a^{n+m}`, T`a^n : a^m = a^{n-m}`, T`(a^n)^m = a^{n \cdot m}`, T`a^n \cdot b^n = (a \cdot b)^n`, T`\frac{a^n}{b^n} = \left(\frac{a}{b}\right)^n`, T`a^0 = 1`, T`a^{-n} = \frac{1}{a^n}`, T`\left(\frac{a}{b}\right)^{-n} = \left(\frac{b}{a}\right)^n`] }),
      t("Корни", { n: 1, f: [T`\sqrt{a} \cdot \sqrt{b} = \sqrt{ab}`, T`\frac{\sqrt{a}}{\sqrt{b}} = \sqrt{\frac{a}{b}}`, T`\left(\sqrt{a}\right)^2 = a`, T`\sqrt{a^2} = |a|`, T`\sqrt[n]{a^m} = a^{\frac{m}{n}}`] }),
    ] },
    { id: "fsu", t: "Формулы сокращённого умножения", ic: "(a+b)²", g: "alg", n: [7, 13, 15], items: [
      t("Разность квадратов", { f: [T`a^2 - b^2 = (a - b)(a + b)`] }), t("Квадрат разности", { f: [T`(a - b)^2 = a^2 - 2ab + b^2`] }), t("Квадрат суммы", { f: [T`(a + b)^2 = a^2 + 2ab + b^2`] }),
      t("Разность кубов", { f: [T`a^3 - b^3 = (a - b)(a^2 + ab + b^2)`] }), t("Сумма кубов", { f: [T`a^3 + b^3 = (a + b)(a^2 - ab + b^2)`] }),
    ] },
    { id: "eq", t: "Уравнения", ic: "=", g: "alg", n: [6, 9, 13, 18], items: [
      t("Разложение на множители", { w: 2, f: [T`ax^2 + bx + c = a(x - x_1)(x - x_2)`] }),
      t("Теорема Виета", { t: T`Для $ax^2 + bx + c = 0$:`, f: [T`\begin{cases} x_1 + x_2 = -\dfrac{b}{a} \\[6pt] x_1 \cdot x_2 = \dfrac{c}{a} \end{cases}`] }),
    ] },
    { id: "abs", t: "Модули", ic: "|x|", g: "alg", n: [15, 18], items: [
      t("Как раскрывать модуль: выражение положительное", { t: "Если внутримодульное выражение положительное, то просто опускаем модуль.", ex: [T`y = |2 - 1| = 2 - 1`] }),
      t("Как раскрывать модуль: выражение отрицательное", { t: "Если внутримодульное выражение отрицательное, то раскрываем модуль, меняя все знаки внутри модуля на противоположные.", ex: [T`y = |1 - 2| = -1 + 2`] }),
      t("Свойства модулей", { n: 1, f: [T`|a \cdot b| = |a| \cdot |b|`, T`\left|\frac{a}{b}\right| = \frac{|a|}{|b|}`, T`|a|^2 = a^2`] }),
    ] },
    { id: "prog", t: "Арифметическая прогрессия", ic: "aₙ", g: "alg", n: [10, 16], items: [
      t("Формулы", { w: 3, n: 1, cols: 3, f: [T`a_n = a_1 + d \cdot (n - 1)`, T`S_n = \frac{a_1 + a_n}{2} \cdot n`, T`d = \frac{a_n - a_m}{n - m}`] }),
    ] },
    { id: "rat", t: "Метод рационализации", ic: "⇄", g: "alg", n: [15], items: [
      t("Было → стало", { w: 2, table: [[T`\log_a f - \log_a g`, T`(a - 1)(f - g)`], [T`a^f - a^g`, T`(a - 1)(f - g)`], [T`|f| - |g|`, T`(f - g)(f + g)`], [T`\sqrt{f} - \sqrt{g}`, T`(f - g)`]] }),
    ] },
    { id: "word", t: "Текстовые задачи", ic: "km", g: "alg", n: [10], items: [
      t("Уравнение пути", { f: [T`S = v \cdot t`], after: "расстояние = скорость · время" }),
      t("Средняя скорость", { f: [T`V_{\text{средняя}} = \frac{S_{\text{суммарное}}}{t_{\text{суммарное}}}`] }),
      t("Схема задач на сплавы и смеси", { w: 2, f: [T`\text{Доля}_1 \cdot m_1 + \text{Доля}_2 \cdot m_2 = \text{Доля}_3 \cdot m_3`] }),
    ] },
    // ---------- геометрия ----------
    { id: "ang", t: "Углы", ic: "∠", g: "geo", n: [1, 17], items: [
      t("Смежные углы", { fig: "adj", t: "В сумме 180°" }), t("Вертикальные углы", { fig: "vert", t: "Равны" }),
      t("Сумма углов многоугольников", { list: ["У треугольника 180°", "У четырёхугольника 360°", "У пятиугольника 540°", "У шестиугольника 720°", T`У $n$-угольника $180^\circ(n - 2)$`] }),
      t("Накрест лежащие углы", { fig: "alt", t: "Равны при параллельных прямых (первый признак параллельности прямых)" }),
      t("Соответственные углы", { fig: "cor", t: "Равны при параллельных прямых (второй признак параллельности прямых)" }),
      t("Односторонние углы", { fig: "one", t: "В сумме 180° при параллельных прямых (третий признак параллельности прямых)" }),
      t("Свойство острых углов прямоугольного треугольника", { fig: "rtAcute", f: [T`\sin A = \cos B`, T`\sin B = \cos A`, T`\operatorname{tg} A = \operatorname{ctg} B`, T`\operatorname{tg} B = \operatorname{ctg} A`], cols: 2 }),
      t("Синус, косинус, тангенс и котангенс тупых углов", { fig: "obtuse", f: [T`\sin\alpha = \sin\beta`, T`\cos\alpha = -\cos\beta`, T`\operatorname{tg}\alpha = -\operatorname{tg}\beta`, T`\operatorname{ctg}\alpha = -\operatorname{ctg}\beta`], cols: 2 }),
    ] },
    { id: "tri", t: "Треугольник", ic: "△", g: "geo", n: [1, 17], items: [
      t("Площадь через высоту", { fig: "triH", f: [T`S = \frac{1}{2} \cdot a \cdot h_a`] }),
      t("Площадь через угол", { fig: "triAng", f: [T`S = \frac{1}{2} \cdot a \cdot c \cdot \sin\alpha`] }),
      t("Площадь через радиус вписанной окружности", { fig: "triIn", f: [T`S = pr`], after: T`$p$ — полупериметр` }),
      t("Площадь через радиус описанной окружности", { fig: "triOut", f: [T`S = \frac{abc}{4R}`] }),
      t("Теорема синусов", { fig: "sines", f: [T`\frac{a}{\sin\alpha} = \frac{b}{\sin\beta} = \frac{c}{\sin\gamma} = 2R`] }),
      t("Теорема косинусов", { fig: "cosines", n: 1, f: [T`a^2 = b^2 + c^2 - 2bc \cdot \cos\alpha`, T`\cos\alpha = \frac{b^2 + c^2 - a^2}{2bc}`] }),
      t("Площадь (формула Герона)", { fig: "heron", f: [T`S = \sqrt{p(p - a)(p - b)(p - c)}`] }),
      t("Средняя линия треугольника", { fig: "midline", list: ["Лежит на серединах сторон", "Параллельна основанию", "Равна половине основания"] }),
      t("Свойство треугольника", { fig: "sides", t: "В любом треугольнике:", list: ["против большей стороны больший угол", "против средней стороны средний угол", "против меньшей стороны меньший угол"] }),
      t("Неравенство треугольника", { fig: "ineq", t: "В любом треугольнике сумма длин двух сторон больше длины третьей стороны.", ex: [T`3 + 4 > 5`, T`3 + 5 > 4`, T`4 + 5 > 3`] }),
    ] },
    { id: "bmp", t: "Биссектриса, медиана и серединный перпендикуляр", ic: "⟋", g: "geo", n: [1, 17], items: [
      t("Теорема о биссектрисе", { fig: "bisThm", f: [T`\frac{a_l}{b_l} = \frac{a}{b}`] }),
      t("Свойство биссектрисы", { fig: "bisProp", t: "Если точка лежит на биссектрисе угла, то она равноудалена от сторон этого угла" }),
      t("Центр вписанной окружности", { fig: "incenter", t: "Центр вписанной в треугольник окружности — это точка пересечения биссектрис" }),
      t("Свойство медианы", { fig: "medArea", t: "Медиана разбивает треугольник на два равновеликих (с одинаковыми площадями)" }),
      t("Медиана прямоугольного треугольника", { fig: "medHyp", t: "В прямоугольном треугольнике медиана, проведённая к гипотенузе, равна половине гипотенузы" }),
      t("Точка пересечения медиан", { fig: "medians", t: "Медианы треугольника пересекаются в одной точке и точкой пересечения делятся в отношении 2 : 1, считая от вершины" }),
      t("Серединный перпендикуляр", { fig: "perpBis", t: "Серединный перпендикуляр — это прямая, выходящая из середины стороны треугольника под прямым углом к этой стороне" }),
      t("Центр описанной окружности", { fig: "circum", t: "Серединные перпендикуляры к сторонам треугольника пересекаются в точке, являющейся центром окружности, описанной около треугольника" }),
      t("Свойство серединного перпендикуляра", { fig: "perpProp", t: "Точка, лежащая на серединном перпендикуляре к отрезку, равноудалена от концов этого отрезка" }),
    ] },
    { id: "eqt", t: "Признаки равенства треугольников", ic: "≅", g: "geo", n: [1, 17], items: [
      t("Первый признак", { fig: "eq1", t: "По двум сторонам и углу между ними" }), t("Второй признак", { fig: "eq2", t: "По стороне и двум прилежащим к ней углам" }), t("Третий признак", { fig: "eq3", t: "По трём сторонам" }),
    ] },
    { id: "sim", t: "Подобие", ic: "∼", g: "geo", n: [1, 3, 14, 17], items: [
      t("Первый признак подобия", { fig: "sim1", t: "По двум углам" }), t("Второй признак подобия", { fig: "sim2", t: "По двум пропорциональным сторонам и углу между ними" }), t("Третий признак подобия", { fig: "sim3", t: "По трём пропорциональным сторонам" }),
      t("Отношение площадей", { fig: "simArea", t: "Отношение площадей подобных треугольников равно квадрату коэффициента подобия", f: [T`\frac{S_{\text{большого}}}{S_{\text{маленького}}} = k^2`] }),
      t("Отношение объёмов", { fig: "simVol", t: "Отношение объёмов подобных фигур равно кубу коэффициента подобия", f: [T`\frac{V_{\text{большей}}}{V_{\text{меньшей}}} = k^3`] }),
      t("Отношение элементов", { t: "В подобных треугольниках отношение периметров, биссектрис, медиан, высот и серединных перпендикуляров равно коэффициенту подобия" }),
      t("Подобие ABC и HBK", { fig: "hbk", t: T`$AK$ и $CH$ — высоты`, f: [T`\cos B = \frac{BK}{AB}`, T`\cos B = \frac{BH}{BC}`], after: T`$\triangle ABC \sim \triangle HBK$ по 2 признаку: $\frac{BK}{AB} = \frac{BH}{BC}$ и угол $B$ — общий` }),
    ] },
    { id: "rt", t: "Прямоугольный треугольник", ic: "◺", g: "geo", n: [1, 17], items: [
      t("Теорема Пифагора", { fig: "pyth", f: [T`c^2 = a^2 + b^2`] }), t("Площадь", { fig: "rtArea", f: [T`S = \frac{a \cdot b}{2}`] }),
      t("Свойство угла 30°", { fig: "r30", t: "Катет, лежащий напротив угла 30°, равен половине гипотенузы" }),
      t("Радиус описанной окружности", { fig: "rtR", f: [T`R = \frac{c}{2}`] }), t("Высота", { fig: "rtH", f: [T`h = \frac{ab}{c}`] }), t("Высота и отрезки гипотенузы", { fig: "rtH2", f: [T`h^2 = de`] }),
    ] },
    { id: "iso", t: "Равнобедренный и равносторонний треугольники", ic: "▲", g: "geo", n: [1, 17], items: [
      t("Равнобедренный: определение", { fig: "isoDef", t: "Две боковые стороны равны, углы при основании равны" }),
      t("Равнобедренный: свойство", { fig: "isoProp", t: "Биссектриса, медиана и высота, проведённые к основанию, совпадают — это один и тот же отрезок" }),
      t("Равносторонний: площадь", { fig: "eqS", f: [T`S = \frac{\sqrt{3}\,a^2}{4}`] }), t("Равносторонний: высота", { fig: "eqH", f: [T`h = \frac{\sqrt{3}\,a}{2}`] }),
      t("Равносторонний: радиус вписанной", { fig: "eqr", n: 1, f: [T`r = \frac{\sqrt{3} \cdot a}{6}`, T`r = \frac{1}{3} \cdot h`] }),
      t("Равносторонний: радиус описанной", { fig: "eqR", n: 1, f: [T`R = \frac{\sqrt{3} \cdot a}{3}`, T`R = \frac{2}{3} \cdot h`] }),
    ] },
    { id: "par", t: "Параллелограмм и ромб", ic: "▱", g: "geo", n: [1, 17], items: [
      t("Площадь через высоту", { fig: "parH", f: [T`S = a h_a`] }), t("Площадь через угол", { fig: "parAng", f: [T`S = ac \cdot \sin\alpha`] }),
      t("Свойство", { fig: "parProp", t: "В параллелограмме сумма углов, прилежащих к любой стороне, равна 180°" }),
      t("Признаки параллелограмма", { n: 1, list: ["Если две стороны равны и параллельны", "Если противоположные стороны попарно равны", "Если диагонали пересекаются и точкой пересечения делятся пополам"] }),
      t("Ромб: площадь через диагонали", { fig: "rhD", f: [T`S = \frac{d_1 \cdot d_2}{2}`] }), t("Ромб: площадь через радиус", { fig: "rhR", f: [T`S = pr`] }),
    ] },
    { id: "trap", t: "Трапеция и четырёхугольники", ic: "⏢", g: "geo", n: [1, 17], items: [
      t("Площадь трапеции", { fig: "trapS", f: [T`S = \frac{a + b}{2} \cdot h`] }),
      t("Средняя линия", { fig: "trapMid", list: ["Лежит на серединах сторон", "Параллельна основаниям", "Равна полусумме оснований"] }),
      t("Свойство", { fig: "trapProp", t: "В трапеции сумма углов, прилежащих к боковой стороне, равна 180°" }),
      t("Свойство равнобедренной трапеции", { fig: "trapIso", f: [T`AH = DK = \frac{AD - BC}{2}`] }),
      t("Признак равнобедренной трапеции", { fig: "trapCirc", t: "Если трапеция вписана в окружность, то она равнобедренная" }),
      t("Площадь произвольного четырёхугольника", { fig: "quad", f: [T`S = \frac{d_1 \cdot d_2 \cdot \sin\alpha}{2}`] }),
    ] },
    { id: "hex", t: "Правильный шестиугольник", ic: "⬡", g: "geo", n: [1, 3, 14, 17], items: [
      t("Площадь", { fig: "hexS", f: [T`S = \frac{3\sqrt{3}\,a^2}{2}`] }), t("Радиус описанной", { fig: "hexR", f: [T`R = a`] }), t("Радиус вписанной", { fig: "hexr", f: [T`r = \frac{\sqrt{3}\,a}{2}`] }),
      t("Диагонали", { fig: "hexD", t: T`Большая диагональ $2a$, меньшая $a\sqrt{3}$` }),
      t("Площади частей", { w: 2, fig: "hexParts", n: 1, cols: 2, f: [T`S_{ABC} = \frac{\sqrt{3}\,a^2}{4}`, T`S_{ABC} = \frac{1}{6} S_{\text{шестиуг.}}`, T`S_{ACDF} = \sqrt{3}\,a^2`, T`S_{ACDF} = \frac{2}{3} S_{\text{шестиуг.}}`] }),
    ] },
    { id: "thm", t: "Теоремы со страшными названиями", ic: "✦", g: "geo", n: [17], items: [
      t("Теорема Птолемея", { fig: "ptol", f: [T`AC \cdot BD = AB \cdot CD + AD \cdot BC`], after: "Работает только для вписанного четырёхугольника" }),
      t("Теорема Менелая", { fig: "menel", t: "Если прямая пересекает две стороны треугольника и продолжение третьей, то", f: [T`\frac{AD}{DB} \cdot \frac{BE}{EC} \cdot \frac{CK}{KA} = 1`] }),
      t("Теорема Чевы", { fig: "ceva", t: "Чевиана — это отрезок в треугольнике, соединяющий вершину треугольника с точкой на противоположной стороне. Если в треугольнике три чевианы пересекаются в одной точке, то", f: [T`\frac{AD}{DB} \cdot \frac{BE}{EC} \cdot \frac{CK}{KA} = 1`] }),
    ] },
    { id: "circ", t: "Окружность", ic: "◯", g: "geo", n: [1, 17], items: [
      t("Площадь круга", { fig: "cArea", f: [T`S = \pi R^2`] }), t("Длина окружности", { fig: "cLen", f: [T`C = 2\pi R`] }),
      t("Вписанный угол", { fig: "inscr", t: "Вписанный угол равен половине дуги, на которую он опирается" }),
      t("Центральный угол", { fig: "centr", t: "Центральный угол равен градусной мере дуги, на которую он опирается" }),
      t("Признак описанного четырёхугольника", { fig: "tangQuad", f: [T`a + c = b + d`] }),
      t("Признак вписанного четырёхугольника", { fig: "cycQuad", f: [T`\angle A + \angle C = 180^\circ`, T`\angle B + \angle D = 180^\circ`] }),
      t("Признак вписанного четырёхугольника (углы)", { fig: "cycQuad2", t: "Если два равных угла между стороной и диагональю опираются на один отрезок, то около четырёхугольника можно описать окружность" }),
      t("Свойство касательной", { fig: "tan1", t: "Касательная к окружности перпендикулярна радиусу, проведённому в точку касания" }),
      t("Свойство касательных", { fig: "tan2", t: "Отрезки касательных к окружности, проведённые из одной точки, равны и составляют равные углы с прямой, проходящей через эту точку и центр окружности" }),
      t("Касательная и секущая", { fig: "tanSec", f: [T`AD^2 = AB \cdot AC`] }),
      t("Касательная и хорда", { fig: "tanChord", f: [T`\alpha = \frac{\smile AB}{2}`] }),
      t("Свойство секущих", { fig: "secants", f: [T`AD \cdot AE = AB \cdot AC`] }),
      t("Свойство хорд", { fig: "chords", f: [T`a \cdot b = c \cdot d`] }),
      t("Равные хорды", { fig: "eqChords", t: "Хорды, стягивающие равные дуги, равны" }),
      t("Площадь описанного многоугольника", { fig: "polyR", f: [T`S = pr`], after: T`$p$ — полупериметр` }),
      t("Касающиеся окружности", { fig: "touch", t: "Линия центров двух касающихся окружностей проходит через точку касания" }),
      t("Вневписанная окружность", { fig: "excir", t: "Вневписанная окружность треугольника — это окружность, касающаяся одной из сторон треугольника и продолжений двух других его сторон. У любого треугольника существует три вневписанных окружности" }),
    ] },
  ];
  try { const XT = window.EGEXTRA; if (XT) { const i = SEC.findIndex((s) => s.id === "word"); SEC.splice(i + 1, 0, ...XT.PROF_ALG); SEC.push(...XT.PROF_GEO); } } catch (e) {}
  window.EGETH = SEC;
  const BOOKS = { prof: { name: "ЕГЭ профиль", exam: "ege", sec: SEC }, ...(window.EGEBOOKS_X || {}) };
  const BK = ["prof", "base", "oge"].filter((k) => BOOKS[k]);

  // ---------- вывод ----------
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TX = (s) => E(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  const FIG = (k) => { try { return window.EGEFIG && window.EGEFIG[k] ? window.EGEFIG[k]() : ""; } catch (e) { console.warn(k, e); return ""; } };
  const mth = (s) => `<span class="et-m">$${s}$</span>`;
  const st = { v: { ege: "th", oge: "th" }, b: { ege: "prof", oge: "oge" }, g: "", n: 0, q: "" };
  try { const s = JSON.parse(localStorage.getItem("ege_th2") || "{}"); if (s.v) Object.assign(st.v, s.v); if (s.b) Object.assign(st.b, s.b); } catch (e) {}
  const save = () => { try { localStorage.setItem("ege_th2", JSON.stringify({ v: st.v, b: st.b })); } catch (e) {} };
  const T0 = () => (typeof tab !== "undefined" && tab === "oge" ? "oge" : "ege");
  const book = () => BOOKS[st.b[T0()]] || BOOKS.prof;
  const SQT = () => { let h = `<div class="et-sq"><table><thead><tr><th class="c">Дес. \\ ед.</th>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((u) => `<th>${u}</th>`).join("")}</tr></thead><tbody>`;
    for (let d = 1; d <= 9; d++) h += `<tr><th>${d}</th>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((u) => `<td>${(d * 10 + u) ** 2}</td>`).join("")}</tr>`; return h + "</tbody></table></div>"; };
  const PWT = () => { const L = { 2: 10, 3: 6, 4: 5, 5: 4, 6: 3, 7: 3, 8: 3, 9: 3 };
    return `<div class="et-pw">${Object.keys(L).map((b) => `<div><b>${mth(b + "^n")}</b>${Array.from({ length: +L[b] + 1 }, (_, n) => `<div>${mth(`${b}^{${n}} = ${String(b ** n).replace(/\B(?=(\d{3})+(?!\d))/g, "\\,")}`)}</div>`).join("")}</div>`).join("")}</div>`; };
  const DICE = () => `<div class="et-dice">${[1, 2, 3, 4, 5, 6].map((b) => [1, 2, 3, 4, 5, 6].map((a) => `<span>${a}${b}</span>`).join("")).join("")}</div>`;
  const TB = (tb) => `<div class="et-ht"><table><thead><tr>${tb.h.map((x) => `<th>${TX(x)}</th>`).join("")}</tr></thead><tbody>${tb.r.map((r) => `<tr>${r.map((x) => `<td>${TX(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const FL = (f, it) => `<ol class="et-f${it.n ? " num" : ""}"${it.cols ? ` style="--c:${it.cols}"` : ""}${it.start ? ` start="${it.start}"` : ""}>${f.map((x) => `<li>${mth(E(x))}</li>`).join("")}</ol>`;
  const EX = (a, after, a2) => `<div class="et-ex"><span>пример</span>${a.map((x) => `<div>${mth(E(x))}</div>`).join("")}${after ? `<div class="et-t">${TX(after)}</div>` : ""}${(a2 || []).map((x) => `<div>${mth(E(x))}</div>`).join("")}</div>`;
  // v63: звёздочка «в избранное» на каждой карточке; ref = книга|раздел|заголовок — по нему карточка находится снова во вкладке «Избранное»
  const favOf = (bk, s, it) => { if (typeof window.favStar !== "function" || !it.h) return ""; const ref = bk + "|" + s.id + "|" + it.h; return favStar("formula", ("f:" + ref).slice(0, 160), (BOOKS[bk] ? BOOKS[bk].name + " · " : "") + it.h, ref); };
  function tile(it, star) {
    let h = `<div class="et${it.w ? " w" + it.w : ""}${it.fig || it.fs ? " hf" : ""}"><div class="et-h">${E(it.h)}${star || ""}</div>`;
    if (it.fig) h += `<div class="et-fig">${FIG(it.fig)}</div>`;
    if (it.fs) { let s = ""; try { s = typeof figSVG === "function" ? figSVG(it.fs) : ""; } catch (e) {} if (s) h += `<div class="et-fig et-fs">${s}</div>`; }
    if (it.sqtab) h += SQT();
    if (it.powtab) h += PWT();
    if (it.dice) h += DICE();
    if (it.defs) h += `<div class="et-defs">${it.defs.map((x) => `<div>${TX(x)}</div>`).join("")}</div>`;
    if (it.t) h += `<div class="et-t">${TX(it.t)}</div>`;
    if (it.list) h += `<${it.n ? "ol" : "ul"} class="et-li">${it.list.map((x) => `<li>${TX(x)}</li>`).join("")}</${it.n ? "ol" : "ul"}>`;
    if (it.f) h += FL(it.f, it);
    if (it.ex) h += EX(it.ex);
    if (it.ext) h += `<div class="et-ex"><span>пример</span>${it.ext.map((x) => `<div class="et-t">${TX(x)}</div>`).join("")}</div>`;
    if (it.pairs) h += `<div class="et-pairs">${it.pairs.map(([fg, f]) => `<div><div class="et-ex"><span>пример</span><div>${mth(E(f))}</div></div><div class="et-fig">${FIG(fg)}</div></div>`).join("")}</div>`;
    if (it.after) h += `<div class="et-t">${TX(it.after)}</div>`;
    if (it.f2) h += FL(it.f2, {});
    if (it.table) h += `<div class="et-tb"><div class="et-th">Было</div><div class="et-th">Стало</div>${it.table.map(([a, b]) => `<div>${mth(E(a))}</div><div>${mth(E(b))}</div>`).join("")}</div>`;
    if (it.steps) h += it.steps.map((s, i) => `<div class="et-st"><b>${i + 1}</b><div><div class="et-t">${TX(s.t)}</div>${s.tb ? TB(s.tb) : ""}${s.ex ? EX(s.ex, s.after, s.ex2) : (s.ex2 || []).map((x) => `<div>${mth(E(x))}</div>`).join("")}</div></div>`).join("");
    return h + "</div>"; }
  const vis = () => book().sec.filter((s) => (!st.g || s.g === st.g) && (!st.n || (s.n || []).includes(st.n)));
  function theory() {
    const B = book(), SC = B.sec, L = vis(), cnt = SC.reduce((a, s) => a + s.items.length, 0), nums = B.exam === "oge" ? [...Array(25)].map((_, i) => i + 1) : B.exam === "ege" ? [...Array(19)].map((_, i) => i + 1) : [];
    const head = `<div class="card et-hero"><div class="et-books">${BK.map((k) => `<button class="${BOOKS[k] === B ? "on" : ""}" onclick="etB('${k}')">${E(BOOKS[k].name)}</button>`).join("")}</div>
      <div class="et-hx"><div><div class="et-k">${E(B.name)} · справочник</div><h2>Все формулы и теоремы в одном месте</h2><div class="mut">Разделов: ${SC.length}, карточек с формулами и чертежами: ${cnt}.${nums.length ? " Выберите номер задания — останутся только нужные разделы." : ""}</div></div>
      <div class="et-ha"><input id="etq" type="search" placeholder="Найти формулу…" aria-label="Найти формулу: косинус, медиана, логарифм" title="Найти формулу" value="${E(st.q)}" oninput="etFind(this.value)"><button onclick="etPrint()" aria-label="Распечатать" title="Распечатать">🖨<span class="et-pt"> Распечатать</span></button></div></div>
      <div class="et-chips"><button class="${!st.g ? "on" : ""}" onclick="etG('')">Все разделы</button><button class="${st.g === "alg" ? "on" : ""}" onclick="etG('alg')">Алгебра</button><button class="${st.g === "geo" ? "on" : ""}" onclick="etG('geo')">Геометрия</button></div>
      ${nums.length ? `<div class="et-nums"><span class="mut">Задание №</span>${nums.map((n) => `<button class="${st.n === n ? "on" : ""}" onclick="etN(${n})">${n}</button>`).join("")}${st.n ? `<button class="et-x" onclick="etN(0)">✕ сбросить</button>` : ""}</div>` : ""}</div>`;
    const toc = `<nav class="et-toc">${L.map((s) => `<a href="#et-${s.id}" onclick="return etGo('${s.id}')"><i>${E(s.ic)}</i>${E(s.t)}</a>`).join("")}</nav>`;
    const body = L.map((s) => `<section class="card et-sec" id="et-${s.id}"><div class="et-sh"><i>${E(s.ic)}</i><div><h3>${E(s.t)}${s.x ? ` <small class="et-xb" title="Раздела не было в справочных материалах — добавлен как дополнение">дополнение</small>` : ""}</h3>${(s.n || []).length ? `<div class="et-tags">${s.n.map((n) => B.exam ? `<button title="Тренажёр по заданию ${n}" onclick="etTrain(${n})">№ ${n}</button>` : `<span>№ ${n}</span>`).join("")}</div>` : ""}${solve(B, s)}</div><button class="et-pr" title="Распечатать раздел" onclick="etPrint('${s.id}')">🖨</button></div>
      <div class="et-g">${s.items.map((it, j) => { const h = tile(it, favOf(st.b[T0()], s, it)), pr = window.EGEPR ? EGEPR.ui(st.b[T0()], s, it, j) : ""; return pr ? h.slice(0, -6) + pr + "</div>" : h; }).join("")}</div></section>`).join("") || `<div class="card mut">Под этот фильтр разделов нет.</div>`;
    return head + `<div class="et-lay">${toc}<div class="et-main">${body}<div class="et-none card mut" hidden>Ничего не нашлось. Попробуйте другое слово.</div></div></div>`;
  }
  window.EGETILE = (ref) => { const [bk, sid, ...hh] = String(ref).split("|"), hd = hh.join("|"), B = BOOKS[bk]; if (!B) return ""; const s = B.sec.find((x) => x.id === sid); if (!s) return ""; const it = s.items.find((x) => x.h === hd); return it ? tile(it, favOf(bk, s, it)) : ""; };
  // v116: карточка (или весь раздел, idx = -1) для доски — то же оформление, что в справочнике, но без звёздочки «в избранное»
  window.EGETILEAT = (sid, idx) => { const s = SEC.find((x) => x.id === sid); if (!s) return ""; const L = idx < 0 ? s.items : [s.items[idx]]; return L.filter(Boolean).map((it) => tile(it, "")).join(""); };
  function seg(t0) { return `<div class="et-seg"><button class="${st.v[t0] === "th" ? "on" : ""}" onclick="etV('th')">📚 Теория и формулы</button><button class="${st.v[t0] === "var" ? "on" : ""}" onclick="etV('var')">${t0 === "oge" ? "📄 Задания и варианты" : "📄 Тренировочные варианты"}</button></div>`; }
  window.etV = (v) => { st.v[T0()] = v; save(); render(); };
  window.etB = (k) => { st.b[T0()] = k; st.n = 0; st.g = ""; save(); render(); scrollTo({ top: 0, behavior: "smooth" }); };
  window.etG = (g) => { st.g = g; st.n = 0; render(); };
  window.etN = (n) => { st.n = st.n === n ? 0 : n; st.g = ""; render(); };
  window.etGo = (id) => { const el = document.getElementById("et-" + id); if (el) { const y = el.getBoundingClientRect().top + scrollY - 130; scrollTo({ top: y, behavior: "smooth" }); } return false; };
  // v151: теория ↔ задания — «Решать задания №X» открывает номер в банке сразу в «Решать подряд» (bkGo — find151.js); etOpenN — справочник по номеру
  function solve(B, s) { const N = (s.n || []).filter((n) => n >= 1); if (!B.exam || !N.length || typeof window.bkGo !== "function") return "";
    return `<div class="et-solve">${N.length === 1 ? `<button class="et-go" onclick="etSolve(${N[0]})"><span aria-hidden="true">▶</span> Решать задания №${N[0]}</button>` : `<span class="et-sl">Решать задания:</span>${N.map((n) => `<button class="et-go" onclick="etSolve(${n})" aria-label="Решать задания №${n}"><span aria-hidden="true">▶</span> №${n}</button>`).join("")}`}</div>`; }
  window.etSolve = (n) => { const ex = book().exam || "ege"; if (typeof window.bkGo === "function") window.bkGo(ex, n, true); };
  window.etOpenN = (bk, n) => { const B = BOOKS[bk]; if (!B) return; const t0 = B.exam === "oge" ? "oge" : "ege"; st.v[t0] = "th"; st.b[t0] = bk; st.g = ""; st.n = +n || 0; st.q = ""; save();
    if (typeof navGo === "function") navGo(t0); else { tab = t0; render(); } scrollTo(0, 0); };
  window.etTrain = (n) => { try { const ex = book().exam || "ege"; GX.exam = ex; GX.mode = "pr"; GX.nums = [n]; tab = "gen"; render(); scrollTo(0, 0); } catch (e) {} };
  function applyFind() { const q = st.q.trim().toLowerCase(), app = document.getElementById("app"); if (!app) return; let any = false;
    app.querySelectorAll(".et-sec").forEach((sec) => { let n = 0; sec.querySelectorAll(".et").forEach((el) => { const ok = !q || el.textContent.toLowerCase().includes(q) || sec.querySelector("h3").textContent.toLowerCase().includes(q); el.hidden = !ok; if (ok) n++; }); sec.hidden = !n; if (n) any = true; });
    const no = app.querySelector(".et-none"); if (no) no.hidden = any; }
  window.etFind = (v) => { st.q = v; applyFind(); };
  window.etPrint = (id) => {
    const B = book(), L = id ? B.sec.filter((s) => s.id === id) : vis(), KV = "0.16.11";
    const css = `body{font:14px/1.45 Arial,Helvetica,sans-serif;color:#111;margin:18px}h1{font-size:20px;margin:0 0 12px}h2{font-size:16px;margin:16px 0 8px;padding:4px 8px;background:#eef;border-radius:6px;page-break-after:avoid}.et-g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.et{border:1px solid #bbb;border-radius:6px;padding:8px;page-break-inside:avoid}.w2{grid-column:span 2}.w3{grid-column:1/-1}.et-h{font-weight:700;font-size:12px;text-transform:uppercase;margin-bottom:4px}.et-fig{padding:6px 0 10px;text-align:center}.et-fig svg{width:100%;max-height:150px;overflow:visible}.et-fig .big{max-height:330px}ol,ul{margin:4px 0;padding-left:20px}.et-f{list-style:none;padding:0;display:grid;grid-template-columns:repeat(var(--c,1),1fr);gap:2px 10px}.et-f.num{list-style:decimal;padding-left:20px}.et-ex>span{font-weight:700;font-size:11px;display:block}.et-tb{display:grid;grid-template-columns:1fr 1fr}.et-tb>div{border-bottom:1px solid #ddd;padding:3px}.et-th{font-weight:700}.et-st{display:flex;gap:6px}.et-sq table,.et-ht table{border-collapse:collapse;width:100%;font-size:11px}.et-sq td,.et-sq th,.et-ht td,.et-ht th{border:1px solid #ccc;padding:2px 3px;text-align:center}.et-pw{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;font-size:11px}.et-dice{display:grid;grid-template-columns:repeat(6,1fr);gap:2px;font-size:12px;text-align:center}.et-defs div{margin:2px 0}.et-pairs{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      .efig line,.efig polygon,.efig polyline,.efig circle,.efig path,.efig ellipse{fill:none;stroke:#111;stroke-width:1.4}.efig .dot{fill:#111;stroke:none}.efig .fill,.efig .fill2{fill:#e4e4f4;stroke:none}.efig .dash{stroke-dasharray:4 3}.efig .thin,.efig .grid{stroke-width:.8}.efig .grid{stroke:#aaa;stroke-dasharray:2 2}.efig .h,.efig .h2,.efig .h2l,.efig .hs{stroke:#3a2fbf;stroke-width:1.8}.efig .dot.h{fill:#3a2fbf}.efig .arw{fill:#111;stroke:none}.efig text{fill:#111;stroke:none;font:13px "Times New Roman",serif}.efig .it{font-style:italic}.efig .quad{fill:#ccc}.efig .soft{stroke:#888}.efig .mutd{stroke:#999}.efig .hl,.efig tspan.hl{fill:#3a2fbf}.efig .mut,.efig .mutt{fill:#666}.et-m{font-size:1.05em}@page{margin:10mm}`;
    const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Справочник ${E(B.name)}</title><style>${css}</style><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/${KV}/katex.min.css"><script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/${KV}/katex.min.js"><\/script><script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/${KV}/contrib/auto-render.min.js"><\/script>
      <script>addEventListener("load",()=>{try{renderMathInElement(document.body,{delimiters:[{left:"$",right:"$",display:false}],throwOnError:false})}catch(e){}setTimeout(()=>print(),500)})<\/script></head><body><h1>Справочник ${E(B.name)}${id ? " · " + E(L[0].t) : ""}</h1>${L.map((s) => `<h2>${E(s.t)}${(s.n || []).length ? ` <small>(№ ${s.n.join(", ")})</small>` : ""}</h2><div class="et-g">${s.items.map(tile).join("")}</div>`).join("")}</body></html>`.replace(/<span class="et-m">\$/g, '<span class="et-m">$\\displaystyle ');
    const u = URL.createObjectURL(new Blob([html], { type: "text/html" })), w = window.open(u, "_blank");
    if (!w) { const a = document.createElement("a"); a.href = u; a.download = "справочник.html"; a.click(); }
    setTimeout(() => URL.revokeObjectURL(u), 120000);
  };
  function hook() {
    for (const [fn, t0] of [["vEge", "ege"], ["vOge", "oge"]]) { if (typeof window[fn] !== "function" || window[fn].__th) continue;
      const old = window[fn]; window[fn] = function () { return seg(t0) + (st.v[t0] === "th" ? theory() : old.apply(this, arguments)); }; window[fn].__th = 1; }
    if (typeof window.render === "function" && !window.render.__th) { const r0 = window.render; window.render = function () { const x = r0.apply(this, arguments); try { if ((tab === "ege" || tab === "oge") && st.v[tab] === "th" && st.q) applyFind(); } catch (e) {} return x; }; Object.assign(window.render, r0); window.render.__th = 1; }
    if (typeof tab !== "undefined" && (tab === "ege" || tab === "oge")) try { render(); } catch (e) {}
  }
  addEventListener("load", hook);
})();
