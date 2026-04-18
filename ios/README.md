# Flaight iOS

SwiftUI app, iOS 17+, single-window chat UI that talks to the Cloudflare Worker.

## Generate the Xcode project

The easiest path is [XcodeGen](https://github.com/yonaskolb/XcodeGen), which turns `project.yml` into a fresh `Flaight.xcodeproj`:

```bash
brew install xcodegen
cd ios
xcodegen generate
open Flaight.xcodeproj
```

### Alternative: create it manually in Xcode

If you don't want XcodeGen:

1. Xcode → File → New → Project… → iOS → App
2. Product Name: **Flaight**, Interface: **SwiftUI**, Language: **Swift**, Storage: **None**
3. Save it *inside* `ios/` (overwriting/merging with the existing `Flaight/` folder is fine — just keep the source files from this repo)
4. In the Project Navigator, delete Xcode's default `ContentView.swift` and `FlaightApp.swift`
5. Drag the contents of `ios/Flaight/` into the project (check "Create groups", don't copy)

## Configure the backend URL

Edit `Flaight/Networking/APIClient.swift`:

```swift
private let baseURL = URL(string: "https://YOUR-WORKER.workers.dev")!
```

For local testing against `wrangler dev`, use `http://localhost:8787` and add this to the Info (Build Settings → Info.plist values, since we use GENERATE_INFOPLIST_FILE):

```
INFOPLIST_KEY_NSAppTransportSecurity = { NSAllowsLocalNetworking = YES }
```

or simpler: just deploy the Worker once and use the HTTPS URL.

## Run

Pick an iPhone 15 simulator, ⌘R. The chat opens with a greeting; type a request like:

> cheapest 10-day trip from Rome to New York in August

and the LLM will call `search_cheapest_dates` on the Worker, then return a short summary plus flight cards.
