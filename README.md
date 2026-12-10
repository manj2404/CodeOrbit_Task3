# CALCORA — Smart Scientific Calculator

**CodeOrbit Internship · Task 3**

CALCORA is a responsive scientific calculator built with plain **HTML, CSS and JavaScript**. It started as a basic four-function calculator and now has scientific functions, calculation history, memory keys, dark and light themes, DEG/RAD modes and full keyboard support.

---

## ✨ Features

### 🧮 Scientific calculations
- Trigonometry: `sin`, `cos`, `tan`, in **DEG** or **RAD** mode
- Logarithms: `log` (base 10) and `ln` (natural log)
- Roots and powers: `√x`, `x²`, `xʸ`, `1/x`, `eˣ`, `10ˣ`
- Factorial `x!`, which also handles decimals such as `0.5!` using the gamma function
- Absolute value `|x|`, percentage `%` and brackets `( )`
- Constants **π** and **e**, plus a **Rand** key for a random number between 0 and 1
- Correct order of operations: brackets → `!` `%` → `^` → `×` `÷` → `+` `−`
- Implicit multiplication: `2π`, `3sin(30)` and `(2)(3)` all work
- Open brackets close themselves, so `2(3+4` gives `14`
- Clean results: `0.1 + 0.2 = 0.3`, and `sin(180°) = 0`
- Clear error messages, for example *Cannot divide by 0*, *log needs x > 0* or *tan undefined*

### 🕘 Calculation history
- Saves your last **30 calculations**, each with the time it was done
- Tap an **expression** to load it back and edit it
- Tap an **answer** to use it in a new calculation
- The **Ans** key inserts the previous result
- History stays saved after you reload the page

### 💾 Memory functions
| Key | Action |
|-----|--------|
| **MC** | Clear memory |
| **MR** | Put the memory value into the expression |
| **M+** | Add the current value to memory |
| **M−** | Subtract the current value from memory |
| **MS** | Store the current value in memory |

An **M** badge on the display shows when something is in memory.

### 🎨 Personalisation
- **Dark and light themes.** The first theme follows your system setting, and after that your choice is remembered.
- **DEG / RAD** switch, shown as a badge on the display

### ⌨️ Extra controls
- **Copy result** button, also available with `Ctrl + C`
- Live preview of the answer while you type
- Responsive layout for desktop, tablet and mobile
- The live preview is announced to screen readers, and every key can be reached with the keyboard

---

## ⌨️ Keyboard shortcuts

| Key | Action |
|-----|--------|
| `0`–`9`, `.` | Numbers |
| `+` `-` `*` `/` | Add, subtract, multiply, divide |
| `^` | Power |
| `(` `)` | Brackets |
| `!` `%` | Factorial, percentage |
| `Enter` or `=` | Calculate |
| `Backspace` | Delete the last entry |
| `Esc` or `Delete` | Clear all |
| `S` `C` `T` | sin, cos, tan |
| `L` `N` | log, ln |
| `R` | Square root |
| `P` `E` | π, e |
| `A` | Ans (previous answer) |
| `?` | Random number |
| `D` | Switch DEG / RAD |
| `Ctrl + C` | Copy the result |

---

## 📁 Project structure

```
CodeOrbit_Task3/
├── index.html   → Page layout: display, keypad, memory row and history panel
├── style.css    → Dark and light themes, layout and responsive design
├── script.js    → Parser, maths functions, history, memory and keyboard handling
└── README.md    → This file
```

---

## 🚀 How to run

1. Download or clone the project folder.
2. Open `index.html` in any modern browser (Chrome, Edge, Firefox or Safari).
3. That's all. There is nothing to install or build.

> In VS Code, you can also right-click `index.html` and choose **Open with Live Server**.

---

## 🛠️ Technologies used

- **HTML5** for the page structure, with ARIA labels
- **CSS3** for the styling, using custom properties for the themes, CSS Grid and media queries
- **JavaScript (ES6+)** for all the logic, with no libraries or frameworks
- **localStorage** to save history, memory, the theme and the angle mode
- **Google Fonts** for the Inter and JetBrains Mono typefaces

---

## 🧠 How it works

CALCORA does **not** use JavaScript's `eval()`, which is unsafe and doesn't know about scientific notation. Instead, `script.js` contains a small **recursive-descent parser**:

1. **Tokenizer.** Splits the expression, such as `3sin(30)+2^2`, into numbers, operators and functions.
2. **Parser.** Evaluates the tokens in order of precedence, one function per level:
   `parseExpression` (+ −) → `parseTerm` (× ÷, implicit ×) → `parseUnary` (−x) → `parsePower` (^) → `parsePostfix` (! %) → `parsePrimary` (numbers, brackets, functions)
3. **Maths functions.** Check their inputs, so for example `log(−1)` or `√(−4)` shows a helpful error instead of `NaN`.
4. **Formatting.** Results are rounded to 12 significant figures. Large numbers get thousands separators, and very large or very small ones switch to scientific notation.

---

## 🧪 Sample calculations

| Expression | Result |
|------------|--------|
| `sin(30)` (DEG) | `0.5` |
| `log(1000)` | `3` |
| `ln(e)` | `1` |
| `√(16) + 2^3` | `12` |
| `5!` | `120` |
| `2π` | `6.28318530718` |
| `−2^2` | `−4` |
| `(−8)^(1/3)` | `−2` |
| `50%` | `0.5` |
| `1 ÷ 0` | *Cannot divide by 0* |

---

## 🔮 Possible future improvements

- Inverse trigonometric functions (sin⁻¹, cos⁻¹, tan⁻¹)
- Hyperbolic functions
- A unit converter mode
- Exporting history as a CSV file

---

## 👤 Author

Built as **Task 3** of the **CodeOrbit Web Development Internship**.