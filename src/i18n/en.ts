export const en = {
  "status.connecting": "Connecting",
  "status.disconnected": "Connection lost, retrying",
  "status.auth_invalid": "Token rejected by Home Assistant",
  "status.demo": "Demo",
  "setup.title": "Connect Home Assistant",
  "setup.body": "Open this wallpaper's properties in Wallpaper Engine and enter your Home Assistant address and a long-lived access token.",
  "setup.token": "Create the token in Home Assistant: your profile > Security > Long-lived access tokens. Wallpaper Engine keeps it in plain text, so use a separate Home Assistant user for the wallpaper.",
  "auth.body": "Home Assistant rejected the token. Check it in the wallpaper's properties; the wallpaper will not retry on its own.",
  "board.empty": "This board has no tiles yet.",
  "board.starter": "Starter board from your areas",
  "boot.ha": "Home Assistant",
  "boot.entities": "Entities",
  "boot.board": "Board",
  "boot.demo": "Demo mode",
  "boot.ready": "Ready",
  "boot.wait": "Waiting",
  "boot.fail": "Failed",
  "tile.unavailable": "Unavailable",
  "tile.readonly": "View only",
  "area.other": "Other",
};

export type Messages = typeof en;
