# Design system

See it in [`design/index.html`](../design/index.html). Values live in [`tokens.css`](../packages/ui/styles/tokens.css).

**The idea: everything is a route.** The connector that joins two steps is the one recognisable thing. The logo is made from
it, the canvas draws it, and an execution is told along it. Everything around it stays quiet.

## Rules

- **Blue** is for what you can do or have selected. **Violet** is only for steps where a model decides. Neither decorates.
- **Status** is a shape, a word and a colour, always together.
- **Lines, not cards.** Related content shares one panel divided by hairlines. A panel never sits inside a panel. Only things that float have a shadow.
- **Radius follows size**: 2 px for ports and checkboxes, 5 px for controls, 8 px for steps and panels.
- **Type** is Inter: 12, 13, 14, 16, 22 and, on the landing page, 44. Weights 400, 500, 600. Sentence case. Figures in columns use tabular numerals.
- **Space** in steps of 4 px. Controls are 32 px high, 44 px on touch.
- **Icons** are Lucide, 16 px, 1.75 stroke. No emoji, no illustrations.
- **Motion** answers an action and takes 120 to 180 ms. The only thing that moves by itself is a running step. Reduced motion turns it all off.
- **Logo**: clear space of one step-square around it; at least 16 px; mono version on photographs and in print.

## Words

Name things as users do: *step*, not node; *execution*, not job. A button says what happens and the confirmation repeats it: Publish, then Published.
Errors say what happened and what to do: "Slack rejected the token. Reconnect Slack." An empty page offers the first action.

## Layout

| Width | Shell | Builder |
| --- | --- | --- |
| From 1280 | 200 px sidebar | Canvas with a 288 px step panel |
| 768 to 1279 | 56 px icon sidebar | Step panel slides over the canvas |
| Below 768 | Top bar and menu | Steps as a vertical list, edited in a full-height sheet. Dragging connections with a thumb is not usable, so branches are changed from a menu |

## Every page defines

Loading (skeleton in the real layout), empty, error with a retry, and no-permission. Every control works by keyboard; the canvas also
has the vertical list as its accessible equivalent. Text meets 4.5:1 and control edges 3:1, checked by `contrast.test.mjs`.
