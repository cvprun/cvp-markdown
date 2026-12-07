# Math and Diagrams

Back to the [[Markdown Tour]].

## Math

Inline math sits in the sentence: the area of a circle is $\pi r^2$ and $e^{i\pi} + 1 = 0$.

A display block stands on its own:

$$
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$

$$
\sum_{k=1}^{n} k = \frac{n(n+1)}{2}
$$

In the visual editor, type `/math` at the bottom to open the math editor with a symbol palette.

## Flowcharts

```mermaid
graph TD
  A[Write markdown] --> B{Preview ok?}
  B -->|Yes| C[Present]
  B -->|No| D[Edit]
  D --> B
```

```mermaid
graph LR
  P[Parser] --> R[Renderer]
  P --> S[Slides]
  P --> E[Editor]
```

## Sequence diagrams

```mermaid
sequenceDiagram
  participant U as User
  participant A as Demo app
  U->>A: Drop a file
  A-->>U: Rendered document
```

Next: [[Badges and Directives]].
