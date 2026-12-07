---
layout: cover
transition: slide-left
---

# Slide Deck Tour

Press **Present** to start · arrows to move · `?` for shortcuts

<!-- Speaker notes live in a comment at the end of a slide. Press N to open the presenter view. -->

---

## Slides are separated by `---`

- Each slide may start with front matter
- `layout`, `transition`, `background`, `fit`
- The first slide's `transition` is the deck default

Content that overflows the 960×540 canvas shrinks to fit.

<!-- Try the pen (P), the laser (L) and the overview (O) here. -->

---
layout: section
---

# Layouts

---
layout: two-cols
transition: fade
---

## Two columns

The left column comes first.

- `layout: two-cols`
- then `::right::`

::right::

## Right column

```ts
const deck = parseSlideDeck(source);
deck.slides.length; // 8
```

---
layout: center
transition: zoom
---

## Math on a slide

$$
\int_0^1 x^2\,dx = \frac{1}{3}
$$

---

## Diagrams too

```mermaid
graph LR
  Write --> Present --> Ink
```

---
layout: quote
---

> Slides are just markdown with a few separators.

---
layout: end
---

# Thank you

Keep the ink when you finish, and the next presentation starts with it.
