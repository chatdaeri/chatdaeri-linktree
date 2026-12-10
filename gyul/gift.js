const endpoint = "https://vomkmhqzkyokjmtzmzyy.supabase.co/functions/v1/gyul-gift";
const form = document.querySelector("#gift-form");
const dialog = document.querySelector("#postcode-dialog");
const postcodeFrame = document.querySelector("#postcode-frame");
const addressSearch = document.querySelector("#address-search");
const addressStatus = document.querySelector("#address-status");
const submitStatus = document.querySelector("#submit-status");
const submitButton = document.querySelector("#submit-button");
const roadAddress = document.querySelector("#road-address");
const postalCode = document.querySelector("#postal-code");
const addressDetail = document.querySelector("#address-detail");
const requestIds = { gift: crypto.randomUUID(), order: crypto.randomUUID() };
const consentDialog = document.querySelector("#consent-dialog");
let postcodeScript;

const photos = [...document.querySelectorAll(".photos img")];
const photoPages = [...document.querySelectorAll("[data-photo-index]")];
let photoIndex = 0;

function showPhoto(index) {
  photos[photoIndex].hidden = true;
  photoPages[photoIndex].removeAttribute("aria-current");
  photoIndex = (index + photos.length) % photos.length;
  photos[photoIndex].hidden = false;
  photoPages[photoIndex].setAttribute("aria-current", "true");
}
for (const control of document.querySelectorAll("[data-photo-step]")) {
  control.addEventListener("click", () => showPhoto(photoIndex + Number(control.dataset.photoStep)));
}
for (const page of photoPages) {
  page.addEventListener("click", () => showPhoto(Number(page.dataset.photoIndex)));
}

const codeForm = document.querySelector("#code-form");
const codeInput = document.querySelector("#gift-code");
const codeStatus = document.querySelector("#code-status");
const codeButton = codeForm.querySelector("button");
const tabs = [...document.querySelectorAll("[data-mode]")];
const payment = document.querySelector("#payment");
const deposit = document.querySelector("#deposit");
const phoneInput = document.querySelector("#phone");
const ordererFields = document.querySelector("#orderer-fields");
const ordererPhoneInput = document.querySelector("#orderer-phone");
const recipientHeading = document.querySelector("#recipient-heading");
const success = document.querySelector("#success");
const orderQuantity = document.querySelector("#quantity");
const total = document.querySelector("#total");
const quantityTotal = document.querySelector("#quantity-total");
const depositHint = document.querySelector("#deposit-hint");
const minus = document.querySelector("#minus");
const plus = document.querySelector("#plus");
const completed = new Set();
let mode = "gift";
let verifiedCode = "";
let quantity = 1;
let submitting = false;
let verifying = false;

function formatPhone(digits) {
  if (digits.length < 3) return digits;
  if (digits.length < 7) return digits.slice(0, 3) + "-" + digits.slice(3);
  return digits.slice(0, 3) + "-" + digits.slice(3, 7) + "-" + digits.slice(7);
}
for (const phoneInput of [document.querySelector("#phone"), ordererPhoneInput]) {
phoneInput.addEventListener("input", event => {
  const value = phoneInput.value;
  let index = value.slice(0, phoneInput.selectionStart).replace(/\D/g, "").length;
  let digits = value.replace(/\D/g, "").slice(0, 11);
  if (event.inputType === "deleteContentBackward" && value.length === phoneInput.previousLength - 1 && formatPhone(digits) === phoneInput.previousFormat && index > 0) {
    digits = digits.slice(0, index - 1) + digits.slice(index);
    index--;
  }
  phoneInput.value = formatPhone(digits);
  phoneInput.previousFormat = phoneInput.value;
  phoneInput.previousLength = phoneInput.value.length;
  let caret = 0;
  while (index > 0 && caret < phoneInput.value.length) {
    if (/\d/.test(phoneInput.value[caret])) index--;
    caret++;
  }
  if (phoneInput.value[caret] === "-" && !event.inputType?.startsWith("delete")) caret++;
  phoneInput.setSelectionRange(caret, caret);
});
}

function renderMode() {
  const order = mode === "order";
  for (const tab of tabs) {
    const selected = tab.dataset.mode === mode;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
    tab.disabled = submitting;
  }
  const activePanel = document.querySelector(order ? "#order-panel" : "#gift-panel");
  if (form.parentElement !== activePanel) activePanel.append(form);
  const finished = completed.has(mode);
  codeForm.hidden = finished || Boolean(verifiedCode);
  form.hidden = finished || (!order && !verifiedCode);
  payment.hidden = !order;
  ordererFields.hidden = !order;
  ordererFields.disabled = !order;
  recipientHeading.hidden = !order;
  document.querySelector('label[for="recipient"]').textContent = order ? "받는 분 이름" : "이름";
  document.querySelector('label[for="phone"]').textContent = order ? "받는 분 연락처" : "번호";
  deposit.required = order;
  success.hidden = !finished;
  success.textContent = order ? "주문 접수 완료. 입금 확인 후 발송해드려요." : "신청 완료";
  submitButton.disabled = submitting;
  submitButton.textContent = submitting ? "신청 중…" : order ? "주문 신청" : "신청";
}

for (const [i, tab] of tabs.entries()) {
  tab.addEventListener("click", () => {
    mode = tab.dataset.mode;
    submitStatus.textContent = "";
    renderMode();
  });
  tab.addEventListener("keydown", event => {
    const keys = { ArrowLeft: 1 - i, ArrowRight: 1 - i, Home: 0, End: 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    tabs[keys[event.key]].click();
    tabs[keys[event.key]].focus();
  });
}

function updateQuantity() {
  orderQuantity.value = String(quantity);
  const amount = (quantity * 25000).toLocaleString("ko-KR") + "원";
  total.textContent = amount;
  quantityTotal.value = amount;
  minus.disabled = quantity === 1;
  plus.disabled = quantity === 2147483647;
}
function changeQuantity(delta) {
  quantity += delta;
  deposit.checked = false;
  depositHint.hidden = false;
  updateQuantity();
}
minus.addEventListener("click", () => changeQuantity(-1));
plus.addEventListener("click", () => changeQuantity(1));
deposit.addEventListener("change", () => { depositHint.hidden = deposit.checked; });
updateQuantity();
codeButton.disabled = false;

async function request(payload) {
  const response = await fetch(endpoint, {
    method: "POST", credentials: "omit",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify(payload),
  });
  return response.json();
}
codeForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (verifying) return;
  verifying = codeButton.disabled = true;
  codeStatus.textContent = "";
  const code = codeInput.value.trim().toUpperCase();
  try {
    const { result } = await request({ action: "verify_code", code });
    if (result === "valid_code") {
      verifiedCode = code;
      codeInput.value = "";
      renderMode();
      if (mode === "gift") form.elements.namedItem("name").focus();
    } else {
      codeStatus.textContent = result === "invalid_code" ? "선물코드를 다시 확인해주세요." :
        result === "rate_limit" ? "잠시 후 다시 시도해주세요." : "코드를 확인하지 못했어요. 다시 시도해주세요.";
    }
  } catch {
    codeStatus.textContent = "코드를 확인하지 못했어요. 다시 시도해주세요.";
  } finally {
    verifying = codeButton.disabled = false;
  }
});

function confirmConsent() {
  document.querySelector("#consent-description").textContent = mode === "order"
    ? "주문 확인과 배송을 위해 주문자와 받는 분의 이름·휴대전화 번호, 받는 분의 우편번호와 주소를 수집합니다. 받는 분의 동의를 받은 정보를 입력해주세요. 배송에 필요한 정보는 택배사에 전달합니다. 관련 거래 기록은 5년간 보관합니다. 동의를 거부할 수 있으며, 거부하면 신청이 완료되지 않습니다."
    : "귤 배송과 배송 문의 처리를 위해 이름, 휴대전화 번호, 우편번호와 주소를 수집합니다. 배송에 필요한 정보는 택배사에 전달되며, 신청일로부터 30일 후 삭제합니다. 동의를 거부할 수 있으며, 거부하면 신청이 완료되지 않습니다.";
  return new Promise((resolve) => {
    consentDialog.returnValue = "";
    consentDialog.addEventListener("close", () => {
      resolve(consentDialog.returnValue === "accept");
    }, { once: true });
    consentDialog.showModal();
  });
}

function loadPostcode() {
  if (window.kakao?.Postcode) return Promise.resolve();
  if (!postcodeScript) {
    postcodeScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
      const timeout = setTimeout(() => reject(new Error("postcode timeout")), 10000);
      script.onload = () => { clearTimeout(timeout); resolve(); };
      script.onerror = () => { clearTimeout(timeout); reject(new Error("postcode unavailable")); };
      document.head.append(script);
    }).catch((error) => {
      postcodeScript = undefined;
      throw error;
    });
  }
  return postcodeScript;
}

addressSearch.addEventListener("click", async () => {
  addressSearch.disabled = true;
  addressStatus.textContent = "";
  try {
    await loadPostcode();
    postcodeFrame.replaceChildren();
    dialog.showModal();
    new window.kakao.Postcode({
      width: "100%",
      height: "100%",
      oncomplete(data) {
        const selected = data.roadAddress || data.autoRoadAddress;
        dialog.close();
        if (!selected || !/^\d{5}$/.test(data.zonecode)) {
          addressStatus.textContent = "도로명 주소가 있는 결과를 선택해주세요.";
          return;
        }
        roadAddress.value = selected;
        postalCode.value = data.zonecode;
        addressDetail.focus();
      },
    }).embed(postcodeFrame, { autoClose: false });
  } catch {
    if (dialog.open) dialog.close();
    addressStatus.textContent = "주소 검색을 열지 못했어요. 잠시 후 다시 눌러주세요.";
  } finally {
    addressSearch.disabled = false;
  }
});
dialog.addEventListener("close", () => postcodeFrame.replaceChildren());

renderMode();
form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submitting || (mode === "gift" && !verifiedCode)) return;
  submitStatus.textContent = "";
  addressStatus.textContent = "";
  const values = Object.fromEntries(new FormData(form));
  if (mode === "order") {
    values.ordererName = values.ordererName.trim();
    values.ordererPhone = values.ordererPhone.replace(/\D/g, "");
    if (values.ordererName.length < 2) {
      submitStatus.textContent = "주문자 이름을 두 글자 이상 적어주세요.";
      document.querySelector("#orderer-name").focus();
      return;
    }
    if (!/^01[016789]\d{8}$/.test(values.ordererPhone)) {
      submitStatus.textContent = "주문자 휴대전화 번호 11자리를 확인해주세요.";
      ordererPhoneInput.focus();
      return;
    }
  }
  values.phone = values.phone.replace(/\D/g, "");
  values.name = values.name.trim();
  if (values.name.length < 2) {
    submitStatus.textContent = "이름을 두 글자 이상 적어주세요.";
    form.elements.namedItem("name").focus();
    return;
  }
  if (!/^01[016789]\d{8}$/.test(values.phone)) {
    submitStatus.textContent = "휴대전화 번호 11자리를 확인해주세요.";
    phoneInput.focus();
    return;
  }
  if (!values.roadAddress || !values.postalCode) {
    addressStatus.textContent = "주소 검색을 눌러 도로명 주소를 선택해주세요.";
    addressSearch.focus();
    return;
  }

  submitting = true;
  renderMode();
  try {
    if (!await confirmConsent()) return;
    const payload = { ...values, mode, requestId: requestIds[mode], consent: true };
    if (mode === "order") Object.assign(payload, { quantity, depositReported: deposit.checked });
    else payload.code = verifiedCode;
    const { result } = await request(payload);
    if (result === "accepted") {
      completed.add(mode);
      form.reset();
      depositHint.hidden = false;
      for (const input of [phoneInput, ordererPhoneInput]) {
        input.previousFormat = "";
        input.previousLength = 0;
      }
      renderMode();
      success.focus();
      return;
    }
    if (result === "invalid_code") {
      verifiedCode = "";
      renderMode();
      codeStatus.textContent = "선물코드를 다시 확인해주세요.";
      codeInput.focus();
      return;
    }
    const messages = {
      duplicate: "이미 선물을 신청한 번호예요.",
      fields: "입력하신 정보를 확인해주세요.",
      rate_limit: "잠시 후 다시 시도해주세요.",
    };
    submitStatus.textContent = messages[result] || "신청을 완료하지 못했어요. 다시 시도해주세요.";
  } catch {
    submitStatus.textContent = "신청 결과를 확인하지 못했어요. 잠시 후 다시 시도해주세요.";
  } finally {
    submitting = false;
    renderMode();
  }
});


