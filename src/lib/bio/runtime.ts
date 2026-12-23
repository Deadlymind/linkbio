/**
 * The only JavaScript an exported page can contain. It is plain ES5, has no dependencies and is
 * left out completely when a page has no countdown, no scheduled link and no video.
 *
 * The page works without it: a countdown shows its date in UTC, a video is a normal link to the
 * video site, and scheduled links stay hidden.
 *
 * The same source drives the builder's preview (see `runTick`), so both behave identically.
 */

/**
 * Shows or hides scheduled blocks and updates countdowns. Reads only `data-` attributes. The date
 * of a countdown changes to the clock of the visitor: "UTC" helps nobody to be on time.
 */
export const TICK_SRC = `function tick(document){var now=Date.now(),i,s=document.querySelectorAll("[data-from],[data-until]");for(i=0;i<s.length;i++){var a=+s[i].getAttribute("data-from")||0,b=+s[i].getAttribute("data-until")||Infinity;s[i].hidden=!(now>=a&&now<b)}var c=document.querySelectorAll("[data-cd]");for(i=0;i<c.length;i++){var el=c[i],t=+el.getAttribute("data-cd")-now,g=el.querySelector(".cd__grid"),d=el.querySelector(".cd__done"),w=el.querySelector(".cd__date time");if(w&&!w.title){w.title=w.textContent;try{w.textContent=new Date(t+now).toLocaleString(document.documentElement.lang||[],{dateStyle:"long",timeStyle:"short"})}catch(e){}}if(!g||!d)continue;if(t<=0){g.hidden=true;d.hidden=false;continue}g.hidden=false;d.hidden=true;var v={d:Math.floor(t/864e5),h:Math.floor(t/36e5)%24,m:Math.floor(t/6e4)%60,s:Math.floor(t/1e3)%60};for(var k in v){var n=g.querySelector('[data-u="'+k+'"]'),x=String(v[k]);if(x.length<2)x="0"+x;if(n&&n.textContent!==x)n.textContent=x}}}`;

/**
 * Click-to-load video. Until the visitor presses play there is no iframe and no request to the
 * video site. The embed address comes from a `data-embed` attribute that the exporter builds
 * from a validated video ID, and it is checked again here before use.
 */
export const VIDEO_SRC = `function video(document){document.addEventListener("click",function(e){var t=e.target;while(t&&t!==document&&!(t.getAttribute&&t.getAttribute("data-embed")))t=t.parentNode;if(!t||t===document)return;var src=t.getAttribute("data-embed");if(!/^https:\\/\\/(www\\.youtube-nocookie\\.com\\/embed|player\\.vimeo\\.com\\/video)\\/[A-Za-z0-9_-]+\\?[a-z0-9=&]+$/.test(src))return;e.preventDefault();var f=document.createElement("iframe");f.src=src;f.title=t.getAttribute("data-title")||t.textContent||"";f.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";f.referrerPolicy="strict-origin-when-cross-origin";f.className="vd__frame";var box=t.parentNode;box.innerHTML="";box.appendChild(f);f.focus()})}`;

export function buildScript(needs: { tick: boolean; video: boolean }): string {
  if (!needs.tick && !needs.video) return "";
  const parts: string[] = [];
  if (needs.tick) parts.push(TICK_SRC, "tick(document);setInterval(function(){tick(document)},1000)");
  if (needs.video) parts.push(VIDEO_SRC, "video(document)");
  return `(function(){${parts.join(";")}})();`;
}

let cachedTick: ((doc: Document) => void) | null = null;

/** Runs the countdown and schedule logic against another document (the preview frame). */
export function runTick(doc: Document): void {
  if (!cachedTick) {
    // The source is a constant from this file, never user input.
    cachedTick = new Function("document", `${TICK_SRC};tick(document)`) as (doc: Document) => void;
  }
  cachedTick(doc);
}
