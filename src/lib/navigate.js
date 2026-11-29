/* Kisi bhi page par jaane ka ek hi tareeka (App.jsx isi event ko sunta hai).
   Pehle har file apna "go" function copy karke rakhti thi. */
export function go(page) {
  window.dispatchEvent(new CustomEvent("qelvaris-navigate", { detail: page }));
}
