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
const requestId = crypto.randomUUID();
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

function confirmConsent() {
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

submitButton.disabled = false;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;
  submitStatus.textContent = "";
  addressStatus.textContent = "";
  const values = Object.fromEntries(new FormData(form));
  values.phone = values.phone.replace(/[\s-]/g, "");
  values.name = values.name.trim();
  if (values.name.length < 2) {
    submitStatus.textContent = "받는 분 이름을 두 글자 이상 적어주세요.";
    form.elements.namedItem("name").focus();
    return;
  }
  if (!/^01[016789]\d{7,8}$/.test(values.phone)) {
    submitStatus.textContent = "휴대전화 번호를 다시 확인해주세요.";
    form.elements.namedItem("phone").focus();
    return;
  }
  if (!values.roadAddress || !values.postalCode) {
    addressStatus.textContent = "주소 검색을 눌러 도로명 주소를 선택해주세요.";
    addressSearch.focus();
    return;
  }

  submitButton.disabled = true;
  try {
    if (!await confirmConsent()) return;
    submitButton.textContent = "신청 중…";
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ ...values, requestId, consent: true }),
    });
    const { result } = await response.json();
    if (response.ok && result === "accepted") {
      form.reset();
      form.hidden = true;
      const success = document.querySelector("#success");
      success.hidden = false;
      success.focus();
      return;
    }
    const messages = {
      duplicate: "이미 신청된 번호예요. 번호를 다시 확인해주세요.",
      fields: "입력하신 정보를 다시 확인해주세요.",
    };
    submitStatus.textContent = messages[result] || "신청을 완료하지 못했어요. 잠시 후 다시 눌러주세요.";
  } catch {
    submitStatus.textContent = "신청 결과를 확인하지 못했어요. 잠시 후 다시 눌러주세요.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "신청";
  }
});

