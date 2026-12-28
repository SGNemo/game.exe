// Lädt das englische Wörterbuch (nur im gebauten Spiel und im Entwicklungsserver, nie im Bot).
import en from 'virtual:kb-en';
import { LANG, setDict, translateDom } from './t';

if (LANG === 'en') {
  setDict(en);
  if (typeof document !== 'undefined' && document.body) { document.documentElement.lang = 'en'; translateDom(document.body); }
}
export { __T } from './t';
