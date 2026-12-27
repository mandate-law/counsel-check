// Code rules for the counsel check: what in a diff suggests a counsel trigger.
//
// Each rule belongs to a trigger id from triggers.json and has one or both of:
//   deps:     package names. Matched only on added lines in dependency manifests (package.json,
//             requirements.txt, Podfile, build.gradle, and so on), as a whole name.
//   patterns: regular expressions. Matched on added lines in any non-manifest, non-lock file.
//
// Rules are deliberately specific (SDK names and telltale APIs), so ordinary code doesn't trip them.
// Triggers with no rules here can't be seen in code (fundraising, incidents, new purposes for data);
// the check lists them for a person to consider, and screens the pull request's own description for them.

export const CODE_RULES = {
  "ai.provider": {
    deps: ["openai", "@anthropic-ai/sdk", "anthropic", "@google/generative-ai", "@google/genai", "google-generativeai", "google-genai",
      "mistralai", "@mistralai/mistralai", "cohere", "cohere-ai", "groq", "groq-sdk", "together-ai", "together", "@aws-sdk/client-bedrock-runtime",
      "@azure/openai", "replicate", "ollama", "litellm", "@ai-sdk/openai", "@ai-sdk/anthropic", "@ai-sdk/google", "langchain-openai", "langchain-anthropic",
      "@langchain/openai", "@langchain/anthropic", "@langchain/google-genai", "openai-agents", "@openai/agents", "claude-agent-sdk",
      "@anthropic-ai/claude-agent-sdk", "@openrouter/ai-sdk-provider"],
  },
  "ai.feature": {
    deps: ["ai", "langchain", "@langchain/core", "llamaindex", "llama-index", "@vercel/ai", "instructor", "guidance", "dspy", "langgraph", "@langchain/langgraph", "pydantic-ai", "crewai"],
    patterns: [/\bchat\.completions\.create\s*\(/, /\bresponses\.create\s*\(/, /\bmessages\.create\s*\(\s*\{[^}]*\bmodel\b/, /\bgenerateContent\s*\(/,
      /\b(generateText|streamText|generateObject|streamObject)\s*\(/, /\bnew\s+Chat(OpenAI|Anthropic|GoogleGenerativeAI)\s*\(/,
      /["'](gpt-[0-9o][\w.-]*|o[134](-mini)?|claude-[\w.-]+|gemini-[\w.-]+)["']/],
  },
  "ai.training": {
    patterns: [/\bfine_tuning\.jobs\b/, /\bfineTuning\.jobs\b/, /\bFineTuningJob\b/, /\bcreate_fine_tuning_job\b/, /\btraining_file\s*[=:]/],
  },
  "agent.remove_confirmation": {
    patterns: [/\b(requireConfirmation|require_confirmation|needsApproval|needs_approval|confirmBeforeAction)\s*[:=]\s*(false|False)\b/,
      /\b(skipConfirmation|skip_confirmation|autoApprove|auto_approve|dangerouslySkipPermissions)\s*[:=]\s*(true|True)\b/],
  },
  "agent.spending": {
    patterns: [/\boff_session\s*[:=]\s*(true|True)\b/, /\boffSession\s*:\s*true\b/, /\bsetup_future_usage\b/, /\bsetupFutureUsage\b/],
  },
  "agent.third_party": {
    deps: ["playwright", "@playwright/test", "playwright-core", "puppeteer", "puppeteer-core", "selenium", "selenium-webdriver",
      "@browserbasehq/stagehand", "@browserbasehq/sdk", "browser-use", "browserbase", "scrapy", "undetected-chromedriver", "crawlee"],
    patterns: [/\bchromium\.launch\s*\(/, /\bpuppeteer\.launch\s*\(/, /\bwebdriver\.(Chrome|Firefox)\s*\(/],
  },
  "agent.talks_to_people": {
    deps: ["twilio", "@vonage/server-sdk", "vonage", "plivo", "retell-sdk", "@vapi-ai/server-sdk", "@vapi-ai/web", "bland"],
    patterns: [/\bcalls\.create\s*\(/],
  },
  "source.sensitive": {
    deps: ["react-native-health", "@kingstinct/react-native-healthkit", "react-native-health-connect", "expo-health-connect",
      "plaid", "plaid-python", "react-plaid-link", "react-native-plaid-link-sdk", "@plaid/link", "mx-platform-node", "teller-connect-react"],
    patterns: [/\bHKHealthStore\b/, /^\s*import\s+HealthKit\b/, /androidx\.health\.connect/, /com\.google\.android\.gms\.fitness/, /\bplaid\.link\b/i],
  },
  "source.device": {
    deps: ["expo-contacts", "react-native-contacts", "expo-location", "react-native-geolocation-service", "@react-native-community/geolocation",
      "expo-camera", "react-native-vision-camera", "expo-image-picker", "react-native-image-picker", "expo-media-library",
      "@react-native-camera-roll/camera-roll", "expo-av", "react-native-audio-recorder-player"],
    patterns: [/\bCNContactStore\b/, /\bCLLocationManager\b/, /navigator\.geolocation\b/, /\bgetUserMedia\s*\(/, /\bPHPhotoLibrary\b/,
      /\bNS(Contacts|Location\w*|Camera|Microphone|PhotoLibrary\w*)UsageDescription\b/,
      /android\.permission\.(READ_CONTACTS|ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION|ACCESS_BACKGROUND_LOCATION|CAMERA|RECORD_AUDIO|READ_MEDIA_IMAGES|READ_EXTERNAL_STORAGE)\b/],
  },
  "source.integration": {
    deps: ["@microsoft/microsoft-graph-client", "@slack/web-api", "@slack/bolt", "dropbox", "@notionhq/client", "nylas", "@googleapis/gmail",
      "@googleapis/calendar", "@googleapis/drive", "google-api-python-client"],
    patterns: [/googleapis\.com\/auth\/(gmail|calendar|drive|contacts)/, /["'](Mail\.Read|Mail\.Send|Calendars\.Read|Calendars\.ReadWrite|Files\.Read\.All|Contacts\.Read)["']/],
  },
  "analytics.replay": {
    deps: ["@fullstory/browser", "@fullstory/react-native", "logrocket", "logrocket-react", "@hotjar/browser", "@sentry/replay", "smartlook-client",
      "smartlook-react-native-wrapper", "@microsoft/clarity", "react-native-clarity", "mouseflow", "@datadog/session-replay"],
    patterns: [/\breplaysSessionSampleRate\b/, /\breplaysOnErrorSampleRate\b/, /\bsessionReplaySampleRate\b/, /\bsession_recording\b/,
      /\bdisable_session_recording\s*:\s*false\b/, /\bhotjar\b.*\bhjid\b/i, /\bautocapture\s*:\s*true\b/],
  },
  "analytics.content_event": {
    deps: ["mixpanel", "mixpanel-browser", "mixpanel-react-native", "@amplitude/analytics-browser", "@amplitude/analytics-react-native", "amplitude-js",
      "@segment/analytics-next", "@segment/analytics-node", "@segment/analytics-react-native", "analytics-node", "posthog-js", "posthog-node", "posthog",
      "posthog-react-native", "@heap/heap-react-native", "rudder-sdk-js", "@rudderstack/analytics-js", "@react-native-firebase/analytics"],
    patterns: [/\bmixpanel\.track\s*\(/, /\bposthog\.capture\s*\(/, /\banalytics\.track\s*\(/, /\bamplitude\.track\s*\(/, /\blogEvent\s*\(\s*analytics\b/],
  },
  "analytics.ads": {
    deps: ["react-native-fbsdk-next", "facebook-sdk", "facebook-business", "react-native-appsflyer", "appsflyer-react-native", "react-native-adjust",
      "react-native-branch", "branch-sdk", "react-native-google-mobile-ads", "@react-native-google-mobile-ads/admob", "google-mobile-ads",
      "expo-tracking-transparency", "react-native-tracking-transparency"],
    patterns: [/\bfbq\s*\(/, /\bttq\.(load|track|page)\s*\(/, /\bsnaptr\s*\(/, /\bgtag\s*\(\s*['"]config['"]\s*,\s*['"]AW-/, /\brequestTrackingAuthorization\b/,
      /\bSKAdNetworkItems\b/, /\bAdServices\b/],
  },
  "marketing.channels": {
    deps: ["@sendgrid/mail", "sendgrid", "@mailchimp/mailchimp_marketing", "mailchimp-marketing", "customerio-node", "@customerio/cdp-analytics-node",
      "@braze/web-sdk", "@braze/react-native-sdk", "onesignal-node", "react-native-onesignal", "@onesignal/node-onesignal", "klaviyo-api", "@iterable/web-sdk", "resend", "postmark"],
  },
  "payments.new": {
    deps: ["stripe", "@stripe/stripe-js", "@stripe/react-stripe-js", "@stripe/stripe-react-native", "braintree", "@paypal/react-paypal-js",
      "@paypal/checkout-server-sdk", "square", "@adyen/api-library", "react-native-purchases", "@revenuecat/purchases-js", "react-native-iap",
      "expo-in-app-purchases", "paddle", "@paddle/paddle-js", "lemonsqueezy.js", "@lemonsqueezy/lemonsqueezy.js"],
    patterns: [/\bsubscriptions\.create\s*\(/, /\bcheckout\.sessions\.create\s*\(/, /\bpaymentIntents\.create\s*\(/, /\bpayment_intents\.create\b/,
      /\bSKPaymentQueue\b/, /\bStoreKit\b.*\bProduct\.products\b/, /com\.android\.billingclient/],
  },
  "audience.minors": {
    patterns: [/\b(parental_?consent|parentalConsent|age_?gate|ageGate|is_?minor|isMinor|under_?13|under13|minimum_?age|minimumAge)\b/i, /\bCOPPA\b/],
  },
  "accounts.deletion": {
    patterns: [/\b(delete_?account|deleteAccount|account_?deletion|accountDeletion|data_?retention|dataRetention|retention_?days|retentionDays)\b/i],
  },
};

// Package names used by Swift, CocoaPods, Gradle, Flutter, Go, Rust, and Ruby, which rarely match the npm or PyPI name.
// Matched only on added lines in dependency manifests.
export const NATIVE_PACKAGES = {
  "ai.provider": /\b(openai-go|openai-java|openai-kotlin|async-openai|ruby-openai|MacPaw\/OpenAI|anthropic-sdk-(go|java|ruby)|anthropic-java|google_generative_ai|generative-ai-(go|swift)|generativeai|firebase-(ai|vertexai)|FirebaseAI|dart_openai)\b/,
  "ai.feature": /\b(langchaingo|langchain4j|semantic-kernel|langchain_dart)\b/,
  "agent.third_party": /\b(chromedp|go-rod|playwright-go|com\.microsoft\.playwright|org\.seleniumhq\.selenium)\b/,
  "agent.talks_to_people": /\b(twilio-(go|ruby|java)|com\.twilio\.sdk|TwilioVoice)\b/,
  "source.sensitive": /\b(com\.plaid\.link|plaid-link-ios|plaid-go|plaid_flutter|androidx\.health\.connect|play-services-fitness)\b/,
  "source.device": /\b(play-services-location|androidx\.camera|geolocator|image_picker|flutter_contacts|contacts_service)\b/,
  "source.integration": /\b(google-api-client|com\.slack\.api|slack-go|slack-ruby-client)\b/,
  "analytics.replay": /\b(FullStory|com\.fullstory|LogRocket|com\.logrocket|Smartlook|com\.smartlook|com\.microsoft\.clarity|clarity_flutter)\b/,
  "analytics.content_event": /\b(mixpanel-(swift|android|iphone|go|ruby)|mixpanel_flutter|com\.mixpanel|Amplitude|com\.amplitude|amplitude_flutter|PostHog|com\.posthog|posthog_flutter|firebase-analytics|Firebase\/Analytics|FirebaseAnalytics|firebase_analytics|com\.segment\.analytics|analytics-swift)\b/i,
  "analytics.ads": /\b(FBSDK\w*|facebook-ios-sdk|com\.facebook\.android|Google-Mobile-Ads-SDK|play-services-ads|google_mobile_ads|AppsFlyer\w*|com\.appsflyer|appsflyer_sdk|com\.adjust\.sdk|adjust_sdk|io\.branch\.sdk|flutter_branch_sdk)\b/,
  "marketing.channels": /\b(sendgrid-(go|ruby|java)|com\.braze|BrazeKit|braze-swift-sdk|OneSignal\w*|com\.onesignal|onesignal_flutter|IterableSDK|KlaviyoSwift)\b/,
  "payments.new": /\b(com\.stripe|StripePayment\w*|stripe-(ios|go|java|android)|flutter_stripe|RevenueCat|com\.revenuecat|purchases_flutter|purchases-ios|com\.android\.billingclient|in_app_purchase|com\.braintreepayments|async-stripe)\b/,
};

// The pull request's own words are screened with the keywords in change-check.mjs, which are written for product
// descriptions. In pull requests these terms usually mean something else (a memory leak, a minor version, a child
// process), so they're ignored there. PROSE_PATTERNS catches the uses that do matter.
export const PROSE_IGNORE = {
  "ai.feature": ["summar", "suggestions"],
  "ai.decisions": ["candidate", "credit", "resume", "scoring", "treatment", "triage", "admission"],
  "agent.new_action": ["file a", "book", "reserv"],
  "agent.third_party": ["password", "credential", "headless"],
  "data.secondary_use": ["aggregate", "benchmark"],
  "source.device": ["location", "mic"],
  "sharing": ["share", "shares", "sharing", "follow", "connections", "community", "collaborat"],
  "analytics.replay": ["replay"],
  "analytics.content_event": ["tracking"],
  "analytics.ads": ["pixel", "attribution"],
  "audience.minors": ["minor", "child", "parent"],
  "audience.new_market": ["android", "ios"],
  "accounts.deletion": ["delet", "retain", "disconnect"],
  "vendor.new_function": ["vendor", "sdk"],
  "company.change": ["acquire", "incorporat"],
  "incident": ["leak", "exposed", "compromis", "hack", "vulnerab", "incident", "unauthorized"],
};
export const PROSE_PATTERNS = {
  "ai.feature": [/\bsummari[sz](e|es|ing|ation)\b/i],
  "ai.decisions": [/\b(job|interview) candidates?\b/i, /\bcredit (scor|decision|risk|check|limit|application)\w*/i, /\b(screen|rank|scor|pars)\w* (resumes?|résumés?|applicants?|candidates?)\b/i, /\bresume (screen|rank|scor|pars)\w*/i],
  "agent.new_action": [/\bbook(s|ing)? (a |an |the )?(flight|hotel|appointment|table|travel|meeting|trip|restaurant)s?\b/i, /\b(make|makes|making|cancel\w*) (a )?reservations?\b/i],
  "source.device": [/\b(user|users'|user's|their|precise|background|device|current) locations?\b/i, /\blocation (permission|access|sharing|data|history)\b/i],
  "sharing": [/\bshar(e|es|ing) (with|their|links?|sheet|button|to)\b/i, /\bfollow(ing)? (other )?users\b/i],
  "analytics.content_event": [/\b(user|usage|event|behaviou?r|conversion) tracking\b/i],
  "audience.minors": [/\bminors\b/i, /\b(for|to|from|of) children\b/i, /\bchildren('s|’s| under)\b/i, /\bparental\b/i, /\bchild (accounts?|users?|safety|profiles?)\b/i],
  "audience.new_market": [/\b(launch\w*|releas\w+|new|first) .{0,25}\b(ios|android) (app|version)\b/i, /\blaunch\w* on (ios|android)\b/i],
  "accounts.deletion": [/\bdelet(e|es|ing|ion of) (the |a |all |their )?(users?|accounts?|customers?|personal|user data|data)\b/i, /\b(account|data) deletion\b/i, /\bretain(s|ing)? .{0,20}\bdata\b/i],
  "vendor.new_function": [/\b(new|switch(ing)? to a|add(ing)? a) (third-party )?(vendor|sdk)\b/i],
  "company.change": [/\b(acquired by|incorporat(e|ing) (the|our|a) (company|business|entity)|articles of incorporation)\b/i],
  "incident": [/\b(security|data|privacy) (incident|exposure)\b/i, /\bunauthorized (agent|access to|charge|purchase|transaction|payment|transfer|disclosure)\w*/i, /\b(data|user|users'|customer|credentials?|passwords?|secrets?|tokens?|(api )?keys?|pii|emails?)( data| info\w*)? (was |were |is |are |has been |have been |got )?(leak\w*|exposed|compromised|stolen)\b/i,
    /\b(leak(s|ed|ing)?|expos(es|ed|ing)) (of )?(user|customer|personal|private|their|credentials|passwords?|secrets?|api keys?|pii)\b/i, /\b(was|were|been|got) hacked\b/i, /\bcompromised (account|system|server|credential|key)s?\b/i],
};

// Dependency manifests: added lines here are read for package names, not code patterns.
export const MANIFEST_FILES = [
  /(^|\/)package\.json$/, /(^|\/)requirements[^/]*\.txt$/, /(^|\/)pyproject\.toml$/, /(^|\/)Pipfile$/, /(^|\/)setup\.(py|cfg)$/,
  /(^|\/)Podfile$/, /(^|\/)Package\.swift$/, /(^|\/)build\.gradle(\.kts)?$/, /(^|\/)libs\.versions\.toml$/, /(^|\/)pubspec\.yaml$/,
  /(^|\/)Gemfile$/, /(^|\/)go\.mod$/, /(^|\/)Cargo\.toml$/, /(^|\/)composer\.json$/, /(^|\/)app\.json$/,
];
// Lock files and generated files are skipped: they repeat the manifest and would only add noise.
export const SKIP_FILES = [
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Podfile\.lock|Gemfile\.lock|poetry\.lock|Pipfile\.lock|uv\.lock|Cargo\.lock|composer\.lock|go\.sum|pubspec\.lock)$/,
  /(^|\/)(node_modules|vendor|dist|build|\.next|Pods)\//, /\.min\.(js|css)$/, /\.(map|snap)$/,
  /(^|\/)\.counsel\//,
];
