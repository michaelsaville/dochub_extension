// DocHub Vault — content script
// Listens for autofill requests from the popup

chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
  if (msg.type !== 'DOCHUB_FILL') return

  const { username, password } = msg

  // Find all password fields on the page
  const pwFields = Array.from(document.querySelectorAll('input[type="password"]'))
  if (pwFields.length === 0) {
    respond({ ok: false, reason: 'No password field found' })
    return
  }

  let filled = 0
  pwFields.forEach(pw => {
    // Fill password
    setNativeValue(pw, password)

    // Walk up to find the form or nearby container, then find username field
    const container = pw.closest('form') || pw.closest('[role="dialog"]') || pw.parentElement?.parentElement
    if (container && username) {
      const userSel = 'input[type="text"], input[type="email"], input[autocomplete="username"], input[autocomplete="email"], input[name*="user"], input[name*="email"], input[id*="user"], input[id*="email"]'
      const userField = container.querySelector(userSel)
      if (userField) setNativeValue(userField, username)
    }
    filled++
  })

  respond({ ok: true, filled })
  return true // keep channel open for async respond
})

function setNativeValue(el, value) {
  const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  if (nativeSetter) nativeSetter.call(el, value)
  else el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}
