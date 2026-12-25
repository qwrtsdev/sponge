Where the game expects a value, you can also write a calculation. It stands in quotation marks and brackets:

```json
"visible": "($count > 3)",
"source_property_name": "((100 - #n) * .01)"
```

| Sign | Does |
|---|---|
| `+` `-` `*` `/` | Calculates with numbers |
| `=` `<` `>` | Compares |
| `and` `or` `not` | Connects comparisons |

## Texts

| Written | Gives |
|---|---|
| `('Level ' + #level)` | Both texts behind each other |
| `(#title - 'ui:shop:')` | The title without this part |
| `('%.3s' * #text)` | The first three bytes. English letters have one, `§` two, Thai letters three |
| `('35' - 0)` | The number 35 |

"Does the text contain this?" is asked by taking it away and looking whether something changed:

```
(not ((#title_text - 'ui:shop:') = #title_text))
```

## Traps

- Write `.5` and never `0.5`, which the game reads as 0.
- There is no `>=` and no `!=`. Write `(not (#n < 5))` and `(not (#a = #b))`.
- `and` and `or` are read from left to right. Use brackets.
- `not` only holds for the next word: `(not (#a = #b))` needs the inner brackets.
- Never divide a text by a number. The game freezes.
- A label shows nothing for a bare number. Put a text in front: `('§r' + #n)`.

{{support pack}}

## References

- [Bedrock Wiki: Texts and numbers](https://wiki.bedrock.dev/json-ui/type-conversion)
- [MCBE Dev Wiki](https://wiki.mcbe.dev/en/)
