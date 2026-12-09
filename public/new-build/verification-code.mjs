// Help phones and pasted email codes without changing server verification rules.
export function bindVerificationCode(input){
 if(!input)return;
 const digits=value=>String(value||'').replace(/[^0-9]/g,'').slice(0,6);
 input.addEventListener('input',()=>{const code=digits(input.value);if(input.value!==code)input.value=code});
 input.addEventListener('paste',event=>{const text=event.clipboardData?.getData('text');if(!text)return;const code=digits(text);if(!code)return;event.preventDefault();input.value=code;input.dispatchEvent(new Event('input',{bubbles:true}))});
}
