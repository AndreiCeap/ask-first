# Records docs/demo.mp4 + docs/demo.gif from one live run: vhs docs/demo.tape
Output docs/demo.mp4
Output docs/demo.gif
Set Width 1280
Set Height 720
Set FontSize 20
Set Theme "TokyoNight"
Set WindowBar ColorfulRight
Set Padding 20
Set TypingSpeed 25ms
# Uses the real API (about 15 calls). Needs a filled-in .env.

Set Shell bash

Hide
Type `export PS1='[andrei]> ' && clear` Enter
Show

Type "# THREAT: an AI agent quietly reads prod/db-password. DEFENSE: ask-first + 1Claw approvals" Enter
Sleep 1s

Type "# THREAT: the agent tries anyway. 1Claw: 403. So it files an approval request." Enter
Type "npm run -s agent" Enter
Wait@20s
Sleep 6s

Type "# DEFENSE: a human reviews it, and rejects." Enter
Type "npm run -s approver -- list" Enter
Wait@20s
Sleep 2s
Hide
Type "ID=$(npm run -s approver -- list | awk 'NR==1{print $1}')" Enter
Wait@20s
Sleep 2s
Show
Type `npm run -s approver -- deny $ID "not today"` Enter
Wait@20s
Sleep 2s
Type "npm run -s agent -- --approval $ID" Enter
Wait@20s
Sleep 6s

Type "clear" Enter
Type "# DEFENSE: second request approved: read-only, that one path, 10 minutes." Enter
Type "npm run -s agent" Enter
Wait@20s
Sleep 2s
Hide
Type "ID=$(npm run -s approver -- list | awk 'NR==1{print $1}')" Enter
Wait@20s
Sleep 2s
Show
Type "npm run -s approver -- approve $ID" Enter
Wait@20s
Sleep 2s
Type "npm run -s agent -- --approval $ID" Enter
Wait@20s
Sleep 6s

Type "clear" Enter
Type "# RESULT: every step in the audit log, hash chain verified." Enter
Type "npm run -s audit -- 10" Enter
Wait@30s
Sleep 8s
