window.__ModuleLoader__.load({
  id: 'dsh-contextbridge',
  factory(require) {
    const { createElement: h, useLayoutEffect, useEffect, useRef, useState, useSyncExternalStore } = require('react')
    const { createPortal } = require('react-dom')
    const inspector = /* __CONTEXTBRIDGE_INSPECTOR__ */ null
    const browserSelector = 'webview[data-sidebar-browser-frame="webview"]'
    const browserTabSelector = 'div[data-sidebar-right-tab][data-sidebar-right-occurrence]'
    const quoteLabel = '网页标注'
    const quoteTitlePrefix = 'ContextBridge · '
    const shortcutId = 'contextbridge.toggle'
    const shortcutBinding = { code: 'KeyB', modifiers: ['control', 'shift'] }
    const quoteIds = new WeakMap()
    let nextQuoteId = 0

    const style = `
.cbridge-browser{position:relative;display:inline-flex;flex:none;align-items:center}
.cbridge-button,.cbridge-remove{appearance:none;display:grid;place-items:center;flex:none;padding:0;cursor:pointer}
.cbridge-button{
  width:28px;height:28px;border:1px solid var(--dsw-alias-border-l2);
  border-radius:var(--dsw-radius-sm,7px);background:var(--dsw-alias-bg-module-platform);
  color:var(--dsw-alias-label-secondary);
}
.cbridge-button:hover,.cbridge-remove:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cbridge-button[aria-pressed=true]{
  color:var(--dsw-alias-state-business-primary);
  border-color:color-mix(in srgb,currentColor 45%,var(--dsw-alias-border-l2));
  background:color-mix(in srgb,currentColor 12%,var(--dsw-alias-bg-layer-1));
}
.cbridge-button:focus-visible,.cbridge-remove:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.cbridge-status{position:absolute;z-index:5;top:calc(100% + 6px);right:0;width:max-content;max-width:220px;padding:6px 9px;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-overlay,#fff);color:var(--dsw-alias-label-primary);box-shadow:0 2px 10px #0003;font-size:12px}
.cbridge-cards{
  display:flex;flex-wrap:wrap;align-content:start;gap:6px;box-sizing:border-box;
  max-height:86px;min-width:0;overflow:auto;padding:3px 14px 2px;margin-bottom:-6px;
}
.cbridge-cards:empty{display:none}
.cbridge-card{
  display:inline-flex;align-items:center;gap:7px;box-sizing:border-box;min-width:0;max-width:100%;
  padding:4px 5px 4px 4px;border:1px solid var(--dsw-alias-border-l2);
  border-radius:9px;background:var(--dsw-alias-bg-module-platform);
  color:var(--dsw-alias-label-primary);font-size:12px;font-weight:500;line-height:18px;
}
.cbridge-card-icon{
  display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:5px;
  color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,currentColor 12%,transparent);
}
.cbridge-card-text{max-width:25em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cbridge-remove{width:20px;height:20px;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary)}
[data-composer-quote][data-cbridge-quote]{display:none}
`

    function pickerIcon(size) {
      return h('svg', { viewBox: '0 0 16 16', width: size, height: size, fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', 'aria-hidden': true },
      h('path', { d: 'M5.25 2.25h-2a1 1 0 0 0-1 1v2m8.5-3h2a1 1 0 0 1 1 1v2m0 5.5v2a1 1 0 0 1-1 1h-2m-5.5 0h-2a1 1 0 0 1-1-1v-2M8 6v4M6 8h4' }))
    }

    async function openInspector(view, signal) {
      const token = crypto.randomUUID()
      const cancelEvent = 'contextbridge:cancel:' + token
      const nextEvent = 'contextbridge:next:' + token
      const start = `(() => {
        const abort = new AbortController();
        const cancelEvent = ${JSON.stringify(cancelEvent)};
        const nextEvent = ${JSON.stringify(nextEvent)};
        const queued = [];
        let waiting;
        const cancel = () => abort.abort();
        const read = event => {
          event.preventDefault();
          if (queued.length > 0) event.detail(queued.shift());
          else waiting = event.detail;
        };
        const finish = () => {
          window.removeEventListener(cancelEvent, cancel);
          window.removeEventListener(nextEvent, read);
          waiting?.(null);
        };
        const contextBridgeDesktop = {
          signal: abort.signal,
          complete(value) {
            if (value === null) finish();
            else if (waiting) {
              const deliver = waiting;
              waiting = undefined;
              deliver(value);
            } else {
              queued.push(value);
            }
          },
        };
        window.addEventListener(cancelEvent, cancel, { once: true });
        window.addEventListener(nextEvent, read);
        try {
          (${inspector})(contextBridgeDesktop);
        } catch (error) {
          finish();
          contextBridgeDesktop.cleanup?.();
          throw error;
        }
      })()`
      const stop = () => {
        try {
          void view.executeJavaScript(
            `window.dispatchEvent(new Event(${JSON.stringify(cancelEvent)})); void 0`,
          ).catch(() => {})
        } catch {
          // The Browser tab may have released this webview.
        }
      }
      signal.addEventListener('abort', stop, { once: true })
      await view.executeJavaScript(start)
      return () => view.executeJavaScript(`new Promise(resolve => {
        const read = new CustomEvent(${JSON.stringify(nextEvent)}, { detail: resolve, cancelable: true });
        if (window.dispatchEvent(read)) resolve(null);
      })`)
    }

    function isAnnotation(value) {
      return value && typeof value.text === 'string' &&
        value.text.startsWith('## 网页标注 · <') && value.text.length <= 48_000 &&
        typeof value.description === 'string' && value.description.trim() &&
        typeof value.selector === 'string' && value.selector.length <= 4_000
    }

    function BrowserButton({ form, sidebarRight, shortcuts, controls, editor, inputActions, useInput }) {
      const [active, setActive] = useState(false)
      const [notice, setNotice] = useState('')
      const [pending, setPending] = useState([])
      const operation = useRef(null)
      const activateRef = useRef(null)
      const phase = useInput(state => state.phase)
      const latestPhase = useRef(phase)
      latestPhase.current = phase
      const catalog = useSyncExternalStore(shortcuts.catalog.subscribe, shortcuts.catalog.getSnapshot)
      const shortcut = catalog.find(entry => entry.id === shortcutId)

      useEffect(() => () => {
        const current = operation.current
        operation.current = null
        current?.abort()
      }, [inputActions, form])

      function canInsert() {
        return editor()?.isContentEditable && latestPhase.current === 'plain'
      }

      function insert(annotation) {
        if (!canInsert()) return false
        const inserted = inputActions.insertQuote(annotation.text, {
          label: quoteLabel,
          title: quoteTitlePrefix + annotation.selector,
          body: annotation.description,
        })
        if (inserted) inputActions.persistDraft()
        return inserted
      }

      async function activate() {
        setNotice('')
        if (operation.current) {
          operation.current.abort()
          return
        }
        if (pending.length) {
          const firstPending = pending.findIndex(annotation => !insert(annotation))
          setPending(firstPending < 0 ? [] : pending.slice(firstPending))
          if (firstPending >= 0) setNotice('输入框暂不可编辑，稍后可重试。')
          return
        }
        if (!canInsert()) {
          setNotice('请先打开可编辑的会话输入框。')
          return
        }

        const tab = form.closest(browserTabSelector)
        const view = tab?.querySelector(browserSelector)
        try {
          if (!view || !/^https?:\/\//i.test(view.getURL()) || view.isLoading()) {
            setNotice('打开网页并等它加载完成后再标注。')
            return
          }
        } catch {
          setNotice('请等网页加载完成后再试。')
          return
        }

        const controller = new AbortController()
        const { signal } = controller
        controls.active?.abort()
        controls.active = controller
        operation.current = controller
        setActive(true)
        const cancel = () => controller.abort()
        const isCurrent = () => form.checkVisibility() && view.checkVisibility() &&
          sidebarRight.focusedTarget(view) !== undefined
        view.addEventListener('did-start-navigation', event => {
          if (event.isMainFrame && !event.isInPlace) cancel()
        }, { signal })
        view.addEventListener('destroyed', cancel, { signal })
        view.addEventListener('render-process-gone', cancel, { signal })
        const visibility = new ResizeObserver(() => {
          if (!isCurrent()) cancel()
        })
        visibility.observe(view)

        let abortListener
        const canceled = new Promise(resolve => {
          abortListener = () => resolve(null)
          signal.addEventListener('abort', abortListener, { once: true })
        })
        try {
          view.focus()
          const next = await Promise.race([openInspector(view, signal), canceled])
          while (next && !signal.aborted) {
            const annotation = await Promise.race([next(), canceled])
            if (signal.aborted || annotation === null || !isCurrent()) return
            if (!isAnnotation(annotation)) {
              setNotice('标注内容过长或不可用。')
              continue
            }
            if (insert(annotation)) {
              setNotice('')
              view.focus()
            } else {
              setPending(items => [...items, annotation])
              setNotice('标注已保留。退出标注后可加入草稿。')
            }
          }
        } catch {
          if (!signal.aborted) setNotice('无法在此网页开启标注，请刷新后重试。')
        } finally {
          visibility.disconnect()
          signal.removeEventListener('abort', abortListener)
          controller.abort()
          if (controls.active === controller) controls.active = null
          if (operation.current === controller) {
            operation.current = null
            setActive(false)
          }
        }
      }

      activateRef.current = activate
      useLayoutEffect(() => {
        controls.buttons.set(form, () => { void activateRef.current?.() })
        return () => { controls.buttons.delete(form) }
      }, [form, controls])

      const label = active ? '退出网页标注' : pending.length ? '将标注加入草稿' : '标注网页元素'
      return h('span', { className: 'cbridge-browser' },
        h('button', {
          type: 'button',
          className: 'cbridge-button',
          title: label + (shortcut?.keys.length ? ' (' + shortcut.keys.join(' ') + ')' : ''),
          'aria-label': label,
          'aria-keyshortcuts': shortcut?.aria,
          'aria-pressed': active,
          onClick: activate,
        }, pickerIcon(16)),
        notice && h('span', { className: 'cbridge-status', role: 'status' }, notice),
      )
    }

    function AnnotationDock({ inputActions, useInput, sidebarRight, shortcuts, controls }) {
      const anchor = useRef(null)
      const formsRef = useRef([])
      const [rail, setRail] = useState(null)
      const [forms, setForms] = useState([])
      const [cards, setCards] = useState([])
      const editor = () => anchor.current?.closest('[data-composer-card]')
        ?.querySelector('[data-composer-input]')

      useLayoutEffect(() => {
        const composer = anchor.current.closest('[data-composer-card]')
        const rail = document.createElement('div')
        rail.className = 'cbridge-cards'
        rail.setAttribute('aria-label', '网页标注')
        composer.prepend(rail)
        setRail(rail)
        const decorated = new Set()
        function syncQuotes() {
          const next = []
          const current = new Set()
          for (const node of editor()?.querySelectorAll('[data-composer-quote]') ?? []) {
            const source = node.querySelector('[data-quote-preview-text]')
            const [label, title, body] = source?.children ?? []
            const remove = node.querySelector('[data-removable] button')
            if (label?.textContent !== quoteLabel || !title?.textContent.startsWith(quoteTitlePrefix) || !body || !remove) {
              continue
            }
            if (!quoteIds.has(node)) quoteIds.set(node, ++nextQuoteId)
            current.add(node)
            node.setAttribute('data-cbridge-quote', '')
            decorated.add(node)
            next.push({
              id: quoteIds.get(node),
              text: body.textContent,
              selector: title.textContent.slice(quoteTitlePrefix.length),
              remove,
            })
          }
          for (const node of decorated) {
            if (current.has(node)) continue
            node.removeAttribute('data-cbridge-quote')
            decorated.delete(node)
          }
          setCards(previous => previous.length === next.length && previous.every(
            (card, i) => card.id === next[i].id && card.remove === next[i].remove && card.text === next[i].text,
          ) ? previous : next)
        }
        // Quote nodes own the underlying draft data and undo history, including restored drafts.
        const observer = new MutationObserver(records => {
          if (records.some(({ target }) => !rail.contains(target))) syncQuotes()
        })
        observer.observe(composer, { childList: true, subtree: true, characterData: true })
        syncQuotes()
        return () => {
          observer.disconnect()
          for (const node of decorated) node.removeAttribute('data-cbridge-quote')
          rail.remove()
        }
      }, [inputActions])

      useEffect(() => {
        const owner = anchor.current.closest('[data-conversation-session]')
        let frame = 0
        function syncForms() {
          frame = 0
          const sessionId = owner?.dataset.conversationSession
          const browserIds = new Set(sidebarRight.openTabs.getSnapshot()
            .filter(tab => tab.sessionId === sessionId && tab.kind === 'browser').map(tab => tab.tabId))
          const next = []
          for (const tab of document.querySelectorAll(browserTabSelector)) {
            if (!browserIds.has(tab.dataset.sidebarRightTab)) continue
            const form = tab.querySelector('form')
            if (form) next.push(form)
          }
          if (formsRef.current.length === next.length &&
              formsRef.current.every((form, index) => form === next[index])) return
          formsRef.current = next
          setForms(next)
        }
        const schedule = () => { if (!frame) frame = requestAnimationFrame(syncForms) }
        const observer = new MutationObserver(records => {
          if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node =>
            node instanceof Element && (node.matches(browserTabSelector + ', form') ||
              node.querySelector(browserTabSelector + ', form')),
          ))) schedule()
        })
        observer.observe(document.body, { childList: true, subtree: true })
        const unsubscribe = sidebarRight.openTabs.subscribe(schedule)
        syncForms()
        return () => {
          cancelAnimationFrame(frame)
          unsubscribe()
          observer.disconnect()
        }
      }, [inputActions, sidebarRight])

      return h('span', { ref: anchor, hidden: true },
        rail && createPortal(cards.map(({ id, text, selector, remove }) => h('span', { key: id, className: 'cbridge-card' },
          h('span', { className: 'cbridge-card-icon' }, pickerIcon(13)),
          h('span', { className: 'cbridge-card-text', title: text + '\n' + selector }, text),
          h('button', { type: 'button', className: 'cbridge-remove', 'aria-label': '移除标注',
            onClick: () => remove.click() },
            h('svg', { viewBox: '0 0 16 16', width: 12, height: 12,
              fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, 'aria-hidden': true },
              h('path', { d: 'm4 4 8 8m0-8-8 8' }),
            ),
          ),
        )), rail),
        forms.map((form, index) => createPortal(h(BrowserButton, {
          form, sidebarRight, shortcuts, controls, editor, inputActions, useInput,
        }), form, form.closest(browserTabSelector)?.dataset.sidebarRightOccurrence ?? index)),
      )
    }

    return {
      inject: ['slots', 'sidebarRight', 'shortcuts'],
      apply(ctx) {
        if (!window.dshDesktop?.browser) return
        const controls = { active: null, buttons: new Map() }
        ctx.effect(() => {
          const sheet = new CSSStyleSheet()
          sheet.replaceSync(style)
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
          return () => {
            document.adoptedStyleSheets = document.adoptedStyleSheets.filter(item => item !== sheet)
          }
        })
        ctx.effect(() => ctx.shortcuts.register({
          id: shortcutId,
          label: () => '切换网页标注',
          aliases: ['网页标注', 'ContextBridge', 'annotation'],
          defaults: {
            'desktop:macos': shortcutBinding,
            'desktop:windows': shortcutBinding,
            'desktop:linux': shortcutBinding,
          },
          regions: ['page', 'editable'],
          modals: [],
          resolve({ target }) {
            const preferred = ctx.sidebarRight.commandTarget(target)
            let fallback
            for (const [form, run] of controls.buttons) {
              if (!form.checkVisibility()) continue
              const browser = ctx.sidebarRight.focusedTarget(form)
              if (!browser) continue
              if (browser.tabId === preferred?.tabId) return { status: 'handled', run }
              fallback ??= run
            }
            return fallback ? { status: 'handled', run: fallback } : { status: 'pass' }
          },
        }))
        ctx.slots.inject('conversation.input.overlay', () => ctx.slots.register({
          name: 'conversation.input.overlay',
          id: 'dsh-contextbridge',
          order: 8,
          label: () => '网页标注',
        }, props => h(AnnotationDock, {
          ...props, sidebarRight: ctx.sidebarRight, shortcuts: ctx.shortcuts, controls,
        })))
      },
    }
  },
})
