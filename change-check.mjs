// check_change: a quick keyword screen of a planned product change against the counsel triggers in
// site/api/counsel-triggers.json. It flags *possible* matches so an agent can stop and ask a human before
// building that part. It is deliberately cautious (it would rather flag too much than miss something) and is
// not legal advice: a change with no keyword hit can still need review, which is why every answer also
// returns the catch-all questions.
//
// Keywords are matched at word boundaries, case-insensitively. A keyword ending in "*" matches any word that
// starts with it ("purchas*" matches purchase, purchases, purchasing). TRIGGER_PATTERNS below adds phrases. Keep the ids here in step with
// counsel-triggers.json; a test checks that every trigger has keywords and no keyword points at a missing id.

export const TRIGGER_KEYWORDS = {
  "ai.feature": ["ai", "llm*", "gpt*", "chatbot*", "chat assistant", "assistant", "copilot", "companion", "summar*", "generative", "genai", "ai-generated", "insights", "suggestions"],
  "ai.provider": ["openai", "anthropic", "claude", "gemini", "mistral", "bedrock", "azure openai", "vertex ai", "groq", "together ai", "model provider", "switch model*", "new model", "zero data retention", "zdr", "data retention setting*"],
  "ai.prompt_data": ["prompt*", "rag", "embedding*", "vector store", "context window", "to the model", "to the llm", "to an llm", "into the llm", "into the model", "to openai", "to anthropic", "to claude", "to gemini", "user data", "user content", "user's data", "user messages", "chat history", "journal*", "conversation history"],
  "ai.decisions": ["hiring", "recruit*", "employment", "candidate*", "credit", "loan*", "lending", "underwrit*", "insurance", "housing", "tenant*", "rental application*", "diagnos*", "treatment", "triage", "admission*", "grading", "eligibility", "risk score*", "scoring", "applicant*", "resume*", "performance review*", "consequential decision*", "significant decision*", "automated decision*", "admt", "decisions about people"],
  "ai.training": ["fine-tun*", "finetun*", "fine tun*", "train on", "training on", "training data", "train the model", "eval set*", "evaluation set*", "evaluate on user*"],
  "agent.new_action": ["on behalf of", "on the user's behalf", "send email*", "send message*", "post to", "posts to", "book*", "reserv*", "purchas*", "buy*", "place order*", "file a", "submit form*", "run code", "execute code", "code execution", "take action*", "autonomous*"],
  "agent.remove_confirmation": ["confirmation", "confirm step", "skip approval", "auto-approve", "auto approve", "without asking", "without confirmation", "scheduled action*", "scheduled task*", "scheduled purchase*", "recurring action*", "recurring order*", "standing instruction*", "autopilot", "background task*"],
  "agent.spending": ["pay", "pays", "payment*", "checkout", "spend*", "stored card*", "card on file", "saved card*", "wallet*", "stripe", "funds", "transfer money", "money transfer*"],
  "agent.third_party": ["scrap*", "crawl*", "browser automation", "headless", "playwright", "puppeteer", "selenium", "log in as", "login as", "sign in as", "user's credentials", "user credentials", "store password*", "stored password*", "password*", "credential*", "computer use"],
  "agent.talks_to_people": ["phone call*", "voice call*", "call people", "calls people", "outbound", "cold email*", "outreach", "text people", "message people", "email people", "contact people", "non-users", "non users"],
  "data.secondary_use": ["research", "aggregate*", "benchmark*", "compare users", "across users", "dataset*", "sell data", "data sale*", "monetiz*", "marketing use", "anonymized data", "de-identified"],
  "source.sensitive": ["health data", "health app*", "health record*", "health information", "health metric*", "health tracking", "healthkit", "google fit", "health connect", "wearable*", "fitbit", "oura", "apple watch", "garmin", "medical", "symptom*", "mental health", "bank account*", "banking", "plaid", "financial account*", "brokerage", "credit card*", "bank transactions", "financial transactions", "spending data"],
  "source.device": ["contacts", "address book", "photo*", "camera", "microphone", "mic", "location", "gps", "geolocation", "bluetooth", "screen recording"],
  "source.integration": ["calendar", "gmail", "outlook", "inbox", "email integration", "google drive", "dropbox", "onedrive", "box.com", "slack", "notion", "imessage", "whatsapp", "messaging integration", "oauth integration", "connect account*", "sync with google", "sync with apple"],
  "sharing": ["share", "shares", "sharing", "shared space*", "public profile*", "profiles", "follow*", "friends", "connections", "community", "collaborat*", "user comment*", "comments section", "commenting", "invite*", "social"],
  "analytics.replay": ["session replay", "replay", "heatmap*", "autocapture", "auto-capture", "fullstory", "hotjar", "logrocket", "smartlook", "microsoft clarity", "mouseflow", "posthog recording*"],
  "analytics.content_event": ["analytics", "tracking", "track event*", "analytics event*", "event propert*", "mixpanel", "amplitude", "segment analytics", "segment.io", "posthog", "heap analytics", "log the prompt", "log prompts", "log user input", "log what the user typed"],
  "analytics.ads": ["ad", "ads", "advertis*", "admob", "pixel", "meta pixel", "facebook sdk", "tiktok pixel", "google ads", "appsflyer", "adjust sdk", "branch.io", "attribution", "retarget*"],
  "marketing.channels": ["push notification*", "marketing email*", "newsletter*", "sms", "text message*", "drip", "promotional", "re-engagement", "win-back"],
  "payments.new": ["subscription*", "paywall", "in-app purchase*", "iap", "pricing", "referral*", "promo*", "coupon*", "discount*", "usage-based", "metered", "billing", "free trial*", "web checkout"],
  "audience.minors": ["kid*", "child*", "teen*", "minor*", "student*", "school*", "under 18", "under 13", "under-13", "coppa", "parent*", "classroom*"],
  "audience.new_market": ["eu", "europe*", "uk", "united kingdom", "canada", "international*", "gdpr", "worldwide", "global launch", "new country", "android", "ios", "app store", "google play", "employer*", "enterprise customer*", "hospital*", "clinic*", "health provider*", "health system*"],
  "accounts.deletion": ["delet*", "retention", "retain*", "keep data", "data export", "disconnect*", "sync to the server", "sync to server", "cloud backup", "move to the cloud", "upload local", "on-device data"],
  "vendor.new_function": ["vendor*", "third-party service*", "third party service*", "new provider", "new sdk", "sdk", "outside the us", "outside the united states", "data center*", "hosting region", "eu region"],
  "terms.change": ["privacy policy", "privacy notice", "terms of service", "terms of use", "consent screen*", "cookie banner*"],
  "company.change": ["fundrais*", "raising money", "seed round", "series a", "series b", "investor*", "acquisition", "acquire*", "merger", "merge with", "new entity", "incorporat*", "spin out", "spin-off"],
  "incident": ["breach*", "incident*", "leak*", "exposed", "compromis*", "hack*", "unauthorized", "vulnerab*", "ransomware", "phishing", "data loss", "never authorized", "didn't authorize", "did not authorize"],
};

// Plain-English wording that single keywords miss, or that would raise false alarms as single words ("train", "voice",
// "price"). Each pattern needs the verb and its object together. Keep them tight: Counsel Check also runs them on pull
// request descriptions.
const PEOPLE = "(users?|customers?|clients?|members?|subscribers?|patients?|shoppers?|visitors?|people|everyone)";
const THEIR_DATA = "((users?|customers?|clients?|members?|patients?)['’]?s? ?(\\w+ )?(data|content|uploads?|files?|chats?|messages?|conversations?|photos?|recordings?|documents?|lists?|records?|info(rmation)?)|(chat|call|message|conversation) (logs?|history|transcripts?|recordings?)|support (tickets?|chats?|emails?)|uploaded (\\w+ )?(files?|photos?|documents?|content))";
const COUNTRIES = "(europe|eea|germany|france|spain|italy|ireland|netherlands|belgium|portugal|poland|sweden|norway|denmark|finland|austria|switzerland|greece|england|scotland|britain|australia|new zealand|japan|(south )?korea|china|india|singapore|hong kong|taiwan|indonesia|vietnam|thailand|philippines|malaysia|brazil|mexico|argentina|colombia|chile|israel|turkey|uae|dubai|saudi arabia|south africa|nigeria|kenya|latin america|asia|africa|middle east|quebec|overseas|abroad|frankfurt|london|dublin|toronto|tokyo|sydney|mumbai)";
const re = (...parts) => new RegExp(parts.join(""), "i");
export const TRIGGER_PATTERNS = {
  "ai.feature": [
    re("\\b(clon(e|es|ing)|imitat\\w+|mimic\\w*|replicat(e|es|ing)) .{0,25}\\bvoices?\\b"), /\bvoice (clon\w+|generat\w+|synthesis|assistant|agent|bot)/i,
    /\btext[- ]to[- ](speech|image|video|music)\b/i, /\b(face[- ]?swap\w*|deep ?fakes?|digital (twin|double|human)s?)\b/i, /\b(talking|video|lifelike|realistic) avatars?\b/i,
    /\bgenerat(e|es|ing) .{0,25}\b(images?|pictures?|videos?|music|songs?|artwork|replies|essays?|stories) .{0,15}\b(from|based on|using) .{0,20}\b(prompts?|descriptions?|text)\b/i,
    /\b(auto(matically)?[- ])?(transcrib(e|es|ing) .{0,25}\b(meetings?|calls?|audio|voice|conversations?|recordings?|visits?|interviews?)|draft(s|ing)? replies)\b/i,
    /\bbot (that|to|which) (answers?|talks?|chats?|helps?|recommends?|responds?|replies|reply)\b/i, /\b(voice|speech) (that |which )?(sounds?|just) like\b/i, /\bauto[- ]?(repl(y|ies)|respon(d|se)s?)\b/i,
    /\b(writ(e|es|ing)|compos(e|es|ing)) .{0,30}\b(letters?|emails?|posts?|essays?|resumes?) .{0,30}\b(automatically|for (users?|customers?|people|job seekers?|students?))\b/i, /\b(open-ended|companion|emotional support) (chat|conversations?)\b/i, /\b(cartoon|ai) (portraits?|avatars?|headshots?)\b/i, /\b(machine learning|neural net\w*|large language model\w*) (feature|model|to)\b/i,
  ],
  "ai.provider": [/\b(switch\w*|mov(e|ing)|chang(e|ing)|upgrad(e|ing)) (to|our|the) .{0,20}\b(ai )?model\b(?! binding)/i, /\b(llama|deepseek|qwen|grok|cohere|perplexity|hugging ?face|openrouter|replicate\.com|kimi|xai)\b/i, /\b(switch|mov|chang|migrat)\w* .{0,25}\bfrom (gpt|claude|gemini|openai|anthropic)\b/i],
  "ai.prompt_data": [re("\\b(send|sends|sending|pass|passes|passing|feed|feeds|feeding|giv(e|es|ing)) .{0,40}\\b(to|into) (the |a |an |our )?(ai|llm|model|chatbot|assistant)\\b")],
  "ai.decisions": [
    /\b(screen|screening|rank|ranking|score|scoring|reject|approve|evaluate|flag|match|matching) (the |our |out |which )?(renters?|borrowers?|employees?|workers?|nurses?|drivers?|patients?|students?|job seekers?|policyholders?|claimants?|insurance claims?)\b/i,
    /\b(layoffs?|lay off|fir(e|ing) (people|workers|employees|staff)|promotions? (for|of) (staff|employees|workers)|productivity scores?|background checks?|admit(ting)? students)\b/i,
    /\b(decid(e|es|ing)|determin(e|es|ing)|predict(s|ing)?) (who|which (person|people|users?|customers?|patients?|workers?|employees?|students?|borrowers?|drivers?))\b/i,
  ],
  "ai.training": [
    re("\\b(teach|teaches|teaching) .{0,20}\\b(ai|models?|llms?)\\b .{0,20}\\b(using|with|from|on)\\b .{0,30}\\b(users?|customers?|uploads?)"),
    re("\\b(re)?train(s|ing|ed)? .{0,40}\\b(on|with|using|from) .{0,30}\\b(", THEIR_DATA, "|users?|customers?)\\b"),
    re("\\b(", THEIR_DATA, ") .{0,20}\\b(to|for) (re)?(train|improv|tun)(e|ing)? .{0,20}\\b(ai|models?|llms?|algorithms?)\\b"),
    /\bimprov(e|es|ing) (our|the) (ai|models?|llms?) (with|on|using|from)\b/i,
  ],
  "agent.new_action": [
    /\b(agent|assistant|bot|ai) (can |will |to |could |should |may |now )?(also |automatically |then )?(send|post|repl|buy|order|book|cancel|delet|remov|edit|chang|updat|fil|sign|submit|schedul|negotiat|transfer|deploy|run|call|email|messag|text)(y|ies|e|es|s|ing|l|ls)?\b/i,
    /\b(let|lets|letting|allow|allows|allowing|have) (the |our |an? )?(agent|assistant|ai) (to )?(?!config|log|test|retry|run tests)\w+/i, /\b(agent|assistant|bot|ai) (bought|sent|posted|deleted|booked|cancell?ed|paid|ordered|signed|emailed|called)\b/i,
  ],
  "agent.remove_confirmation": [
    /\b(remov|drop|skip|bypass|disabl|eliminat|relax)\w* .{0,20}\b(approval|approvals|approve|confirm(ation)?|human review|sign-?off)\b/i, /\bwithout (a |any )?(person|human|user|approval|review|supervision|permission)( in the loop| approving| checking| approval| review)?\b/i,
    /\b(run|runs|running) .{0,15}\b(agent|assistant|bot) .{0,15}\b(every (day|night|hour|week|morning)|overnight|unattended|on a schedule)\b/i,
  ],
  "agent.third_party": [
    /\b(log|logs|logging|sign|signs|signing) in ?to .{0,30}\b(as|for) (the |a |our |their )?(users?|customers?)\b/i, /\b(collect|copy|copies|pull|harvest|gather|extract)(s|ing)? .{0,25}\bfrom .{0,25}\b(web ?(pages?|sites?)|pages|amazon|linkedin|google maps|zillow|craigslist|competitors?)\b/i,
  ],
  "agent.talks_to_people": [
    /\b(agent|assistant|bot|ai) .{0,25}\b(calls?|phones?|emails?|texts?|messages?) .{0,20}\b(restaurants?|business(es)?|stores?|shops?|suppliers?|landlords?|doctors?|people|leads?|prospects?|candidates?|compan(y|ies)|offices?|providers?)\b/i,
    /\b(agent|assistant|bot|ai) .{0,40}\b(by|over the|on the) phone\b/i, /\b(robo|auto)[- ]?(call|dial)\w*/i,
  ],
  "data.secondary_use": [
    /\b(publish|releas|shar|report)(e|es|ing)? .{0,15}\b(statistics|stats|trends|insights|usage data|data) .{0,20}\b(about|on|from|with) .{0,15}\b(users?|customers?|investors?|partners?|advertisers?|researchers?)\b/i,
    re("\\b(sell|sells|selling|rent(ing)?|licens(e|es|ing)|trad(e|ing)|monetiz\\w+) .{0,20}\\b", THEIR_DATA, "\\b"), re("\\b(give|gives|giving|hand(ing)?|provid(e|es|ing)|send|sends|sending) .{0,20}\\b", THEIR_DATA, " .{0,10}\\bto .{0,15}\\b(partners?|advertisers?|brokers?|third part(y|ies)|sponsors?|investors?)\\b"),
    re("\\b(give|gives|giving) .{0,15}\\b(partners?|advertisers?|brokers?|third part(y|ies)|sponsors?) .{0,20}\\b(access to|our|the) .{0,15}\\b", THEIR_DATA),
  ],
  "source.sensitive": [
    /\b(period|cycle|ovulation) track\w+/i, /\b(track|read|monitor|log|measur)(s|e|ing)? .{0,15}\b(periods?|fertility|pregnanc\w+|moods?|sleep|weight|blood|glucose|medications?|heart rate)\b/i, /\b(fertility|pregnanc(y|ies)|menstrual|ovulation|therapy|therapist|depression|anxiety|prescriptions?|genetic|dna test\w*|hiv|sexual orientation|immigration status|social security numbers?|ssns?|passport numbers?|driver'?s licen[sc]es?|(medical|health|legal|tax) advice|stock (tips|picks)|investment advice)\b/i,
    /\b(import|sync|connect|link)\w* .{0,30}\b(banks?|brokerages?|payroll)\b/i,
  ],
  "source.device": [
    /\b(facial|face|voice|iris|palm|fingerprint)[- ]?(recognition|scan\w*|id|match\w*|prints?|unlock|verification|login)\b/i, /\b(photo id|government id|identity (verification|check)|biometric\w*|fingerprint (or|and|login|reader)|webcam|selfies?)\b/i,
    /\brecord(s|ing)? .{0,15}\b(calls?|meetings?|conversations?|audio|voices?|screens?)\b/i, /\b(detect|read|analy[sz]|recogni[sz])\w* .{0,15}\bemotions?\b/i,
  ],
  "sharing": [/\b(show|shows|showing|see|sees|seeing) .{0,20}\b(other|each other['’]s|another) (users?|members?|customers?|people|progress|activity|profiles?|documents?|data)['’]?s?\b/i, /\bother (users|members|customers)['’]? (\w+ )?(progress|activity|scores?|profiles?|posts?)\b/i, /\b(let|lets|letting|allow\w*) .{0,15}\b(users?|members?|customers?|people) .{0,15}\b(post|publish|upload|comment|messag|review|chat|dm)\w*/i, /\bpublic (feed|posts?|galler(y|ies)|leaderboards?|pages? for users)\b/i, /\b(direct|private) messag(es|ing) between\b/i, /\buser[- ](generated|submitted) content\b/i],
  "analytics.content_event": [/\b(record|log|track|captur|measur)(s|e|es|ing)? (what|which|how|where|everything) .{0,20}\b(users?|customers?|visitors?|people|they)\b/i],
  "marketing.channels": [/\bsend(s|ing)? .{0,30}\b(offers?|deals?|digests?|promotions?|reminders?|announcements?|campaigns?)\b/i, re("\\b(text|sms|email|e-mail|message|notify)(s|ing)? (all |our |the |every |existing |past |inactive )*", PEOPLE, "\\b.{0,30}\\b(about|with|remind\\w*|offers?|deals?|sales?|news|updates?|new)"), /\b(email|sms|text|marketing) (blast|campaign)s?\b/i],
  "payments.new": [
    /\b(rais|increas|lower|cut)(e|es|ing|ting)? .{0,20}\b(prices?|fees?)\b/i, /\bchang(e|es|ing) (the |our )?(prices?|fees?|pricing) (of|for|to)\b/i, /\b(late|processing|service|cancellation|setup|activation) fees?\b/i, /\b(lifetime|limited[- ]time|introductory|black friday) (deals?|offers?|plans?|price)\b/i, /\bprice (increase|change|hike)s?\b/i, /\bcharg(e|es|ing) (for|users?|customers?|people|more|extra|a fee|per)\b/i, /\bset(s|ting)? .{0,15}\bprices? (per|by|for each|based on|using)\b/i,
    /\b(personali[sz]ed|dynamic|surge) pric\w+/i, /\bauto[- ]?renew\w*/i, /\b(harder|easier|flow|button|steps?|way) to cancel\b/i, /\bcancel(l?ation)? (flow|page|fee|policy)\b/i, /\brefund(s|ing)? (policy|window|rules?)\b/i, /\b(gift cards?|store credits?|loot box\w*)\b/i,
  ],
  "audience.minors": [/\b(date of birth|birth ?dates?|how old)\b/i, /\b1[0-7][- ]year/i, /\bages? (of )?(1[0-7]|[4-9])\b/i, /\b(1[0-7]|[4-9])[- ]year[- ]olds?\b/i, /\b(lower|remov|chang)\w* .{0,15}\b(age (limit|gate|check|requirement)|minimum age)\b/i],
  "audience.new_market": [re("\\b(launch|open|expand|sell|offer|releas|roll|ship|translat|locali[sz]|available|market|customers?|users?|sign ?ups?|start)\\w* .{0,40}\\b(in|to|into|for|across|from) .{0,25}\\b", COUNTRIES, "\\b"), /\boutside (of )?(the )?(us|usa|u\.s\.|united states|america)(?![a-z0-9])/i],
  "accounts.deletion": [
    /\b(keep|keeps|keeping|stor(e|es|ing)|sav(e|es|ing)|hold(ing)?) .{0,40}\b(for|longer than|up to) .{0,12}\b(months?|years?|ever|longer|indefinitely)\b/i, /\b(keep|stor(e|ing)|sav(e|ing)) .{0,20}\b(chats?|messages?|users?|customers?|recordings?|personal|uploads?|photos?) .{0,20}\bfor .{0,12}\b(days?|weeks?)\b/i, /\b(stop|no longer|never) (delet|remov|purg|eras)\w*/i, /\bback(s|ing)? up .{0,30}\b(photos?|messages?|files?|contacts?|data) .{0,15}\bto (our|the)\b/i, /\b(keep|stor(e|ing)) .{0,30}\b(forever|indefinitely|longer)\b/i,
    /\b(stor(e|es|ing)|mov(e|es|ing)|upload(s|ing)?|cop(y|ies|ying)|sync(s|ing)?) .{0,40}\b(on|to|in) our (own )?(servers?|cloud)\b/i, /\b(clos(e|es|ing)|remov(e|es|ing)|eras(e|es|ing)) (a |the |their |inactive |old |user |customer )+(accounts?|data)\b(?! (menu|dropdown|button|page|icon|link))/i,
  ],
  "vendor.new_function": [/\b(hire|hiring|sign up with|adopt|adopting|start using) (a |an |another )?(new )?.{0,20}\b(vendor|provider|supplier|contractor|agency|processor)\b/i, re("\\b(mov(e|es|ing)|host(s|ed|ing)?|stor(e|es|ed|ing)|migrat(e|es|ing)|transfer(ring)?) .{0,40}\\b(in|to) .{0,15}\\b", COUNTRIES, "\\b"), /\b(outsourc\w+|offshor\w+)\b/i],
  "company.change": [/\b(being|be|get(ting)?|been) (acquired|bought)\b/i, /\b(sell|selling|buy|buying) (the|our|another|a) (company|business|startup|competitor)\b/i, /\b(raise|raising|close|closing) .{0,15}\b(round|capital|funding|safes?)\b/i],
  "terms.change": [
    /\b(privacy (policy|notice|statement)|terms (of (service|use|sale)|and conditions|& conditions)|user agreement|eula|cookie policy)\b/i,
    /\b(consent|cookie|opt[- ]?(in|out)) (banners?|screens?|forms?|box(es)?|checkbox(es)?|prompts?|flows?|dialogs?|pop-?ups?|toggles?)\b/i, /\b(remov|skip|hid|pre-?check|chang)\w* .{0,15}\bconsent\b/i, /\barbitration|class[- ]action (clause|waiver)s?|waiver of class actions?|liability (cap|waiver)s?\b/i,
  ],
  "incident": [
    /\b(some(one|body)|strangers?|attackers?|intruders?|outsiders?|an employee|a (user|customer|contractor)) .{0,20}\b(accessed|got into|broke into|saw|stole|downloaded|logged in(to)?) (our|the|a|an|another|other|someone|customer|user|private)\b(?! (wrong|right|new|latest))/i, /\b(bucket|database|customer (files?|records?|data)|user (files?|records?|data)) .{0,20}\b(was|were|left) (publicly|public|open to|unprotected|visible to|stolen)\b/i, /\b(user|customer|someone) (did ?n['o]t|never) (want|ask for|approve|agree)\b/i,
    /\b(lost|stolen|missing) .{0,10}\b(laptops?|devices?|phones?|drives?|keys?|backups?)\b/i, /\b(wrong (person|customer|user|recipient)|another (user|customer)['’]s (data|account|files?|info\w*))\b/i,
  ],
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const toRegex = (kw) => {
  const prefix = kw.endsWith("*");
  const body = escape(prefix ? kw.slice(0, -1) : kw).replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^a-z0-9])${body}${prefix ? "" : "(?![a-z0-9])"}`, "i");
};
const COMPILED = Object.fromEntries(
  Object.entries(TRIGGER_KEYWORDS).map(([id, kws]) => [id, kws.map((k) => [k.replace(/\*$/, ""), toRegex(k)])]),
);

// Returns [{ id, matched_terms }] in the order the triggers are listed, using the trigger ids given.
export function matchTriggers(text, triggerIds, limit = 5) {
  const t = String(text || "");
  const out = [];
  for (const id of triggerIds) {
    const hits = (COMPILED[id] || []).filter(([, re]) => re.test(t)).map(([k]) => k);
    for (const p of TRIGGER_PATTERNS[id] || []) {
      const m = t.match(p);
      if (m) hits.push(m[0].trim().replace(/\s+/g, " ").toLowerCase().slice(0, 60));
    }
    if (hits.length) out.push({ id, matched_terms: [...new Set(hits)].slice(0, limit) });
  }
  return out;
}
