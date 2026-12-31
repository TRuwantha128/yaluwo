// Finds the sentences people read and lets src/i18n swap them for Sinhala or Tamil.
// The source stays in plain English: <p>{n} of {m} seats left</p> becomes a lookup of
// "{0} of {1} seats left". When there is no translation, the English shows.
const SKIP_ATTR = new Set(['className', 'style', 'to', 'href', 'src', 'id', 'key', 'd', 'name', 'htmlFor', 'value', 'type', 'viewBox', 'points', 'transform', 'path', 'mode', 'rel', 'target', 'capture', 'accept'])
const SKIP_CALL = /^(get|post|put|del|upload|download|navigate|fetch|require|querySelector|querySelectorAll|getElementById|URL|RegExp|register|getItem|setItem|has)$/
const human = (s) => /[A-Za-z]{2,}|^ h( |$)/.test(s)
const clean = (raw) => {
  // The same white-space rules React uses for text in JSX
  const lines = raw.split(/\r\n|\n|\r/)
  let last = 0
  lines.forEach((l, i) => { if (/[^ \t]/.test(l)) last = i })
  return lines.map((l, i) => {
    let x = l.replace(/\t/g, ' ')
    if (i !== 0) x = x.replace(/^ +/, '')
    if (i !== lines.length - 1) x = x.replace(/ +$/, '')
    return x && i !== last ? `${x} ` : x
  }).join('')
}

export default function i18nPlugin({ types: t }, { collect } = {}) {
  const calleeName = (c) => c.name ?? c.property?.name ?? ''
  return {
    name: 'yaluwo-i18n',
    visitor: {
      Program: {
        exit(path, state) {
          if (!state.used?.size) return
          path.unshiftContainer('body', t.importDeclaration([...state.used].map((n) => t.importSpecifier(t.identifier(`_${n}`), t.identifier(n))), t.stringLiteral('/src/i18n/runtime.js')))
        },
      },
      JSXElement: {
        exit(path, state) {
          const kids = path.node.children.filter((c) => !(t.isJSXText(c) && !clean(c.value)) && !(t.isJSXExpressionContainer(c) && t.isJSXEmptyExpression(c.expression)))
          const isIcon = (c) => t.isJSXElement(c) && !c.children.length && !c.openingElement.attributes.some((a) => a.name?.name === 'children')
          let a = 0
          let b = kids.length
          while (a < b && isIcon(kids[a])) a++
          while (b > a && isIcon(kids[b - 1])) b--
          const mid = kids.slice(a, b)
          const texts = mid.filter((c) => t.isJSXText(c))
          if (mid.length === 1 && texts.length === 1) return collect?.(clean(mid[0].value).trim(), state)
          if (!texts.some((c) => human(clean(c.value)))) return
          let key = ''
          const parts = []
          for (const c of mid) {
            if (t.isJSXText(c)) key += clean(c.value)
            else if (t.isJSXExpressionContainer(c) && t.isStringLiteral(c.expression)) key += c.expression.value
            else {
              key += `{${parts.length}}`
              parts.push(t.isJSXExpressionContainer(c) ? c.expression : t.isJSXSpreadChild(c) ? c.expression : c)
            }
          }
          collect?.(key.trim(), state)
          ;(state.used ??= new Set()).add('tx')
          const call = t.jsxExpressionContainer(t.callExpression(t.identifier('_tx'), [t.stringLiteral(key), t.arrayExpression(parts)]))
          path.node.children = [...kids.slice(0, a), call, ...kids.slice(b)]
        },
      },
      TemplateLiteral(path, state) {
        if (!path.node.expressions.length) {
          const v = path.node.quasis[0].value.cooked.trim()
          if (collect && / /.test(v) && /^[A-Z]/.test(v)) collect(v, state)
          return
        }
        if (t.isTaggedTemplateExpression(path.parent)) return
        const raw = path.node.quasis.map((q) => q.value.cooked)
        if (!raw.some(human)) return
        for (let p = path.parentPath; p; p = p.parentPath) {
          if (p.isJSXAttribute() && SKIP_ATTR.has(p.node.name.name)) return
          if ((p.isCallExpression() || p.isNewExpression()) && SKIP_CALL.test(calleeName(p.node.callee))) return
          if (p.isFunction() || p.isProgram()) break
        }
        const key = raw.reduce((s, q, i) => s + (i ? `{${i - 1}}` : '') + q, '')
        if (/^[\w-]*:(?! )|https?:|[;=]|^\/|bg-|text-|\$/.test(key)) return
        collect?.(key.trim(), state)
        ;(state.used ??= new Set()).add('tt')
        path.replaceWith(t.callExpression(t.identifier('_tt'), [t.stringLiteral(key), t.arrayExpression(path.node.expressions)]))
      },
      StringLiteral(path, state) {
        if (!collect || path.findParent((p) => p.isImportDeclaration() || (p.isJSXAttribute() && SKIP_ATTR.has(p.node.name.name)) || (p.isCallExpression() && SKIP_CALL.test(calleeName(p.node.callee))))) return
        const v = path.node.value.trim()
        if (!/[a-z]{2}/.test(v) || !/^[A-Z0-9]/.test(v) || /^[A-Z][A-Za-z]+\/|bg-|^[A-Z]\w+[A-Z]\w+$/.test(v)) return
        if (path.parentPath.isBinaryExpression() || (path.parentPath.isObjectProperty() && path.key === 'key')) return
        collect(v, state)
      },
    },
  }
}
