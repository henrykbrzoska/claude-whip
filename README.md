# Whip for Claude Code

Whip adds a **Whip** button above the Claude Code prompt. It plays a short whip-crack animation (an SVG whip in Desktop, VS Code and mobile; text frames in the terminal) and sound, asks for a concise status report without changing the current task, and—while Claude is working—queues a request to stop over-analysing and finish.

The status question uses the same side-conversation mechanism as `/btw`. It does not interrupt a running tool. Each status request is a separate model request and may use tokens.

## Install

In a terminal Claude Code session, run:

```text
/plugin install whip --marketplace henrykbrzoska/claude-whip
```

Confirm adding the marketplace and choose an installation scope.

From a shell:

```sh
claude plugin install whip --marketplace henrykbrzoska/claude-whip
```

### Claude Desktop

A plugin installed at user scope from a terminal also loads in local Claude Desktop Code sessions. In Desktop you can instead click **+** next to the prompt, choose **Plugins → Add marketplace**, enter `henrykbrzoska/claude-whip`, and then choose **Add plugin** for `whip`.

Start a new local Code session after installation. The button is intended for the desktop Code interface; sound and animation depend on host support.

## Update

From a shell:

```sh
claude plugin marketplace update claude-whip
claude plugin update whip@claude-whip
```

Then start a new session (terminal or Desktop Code) to load the new version.

## Use

Click **Whip** (or use its `w` hotkey) above the prompt:

- Claude receives a status question in a side conversation and displays up to three short lines: done, in progress, and remaining or blocked.
- If Claude is working, a message asking it to finish by the shortest correct path is queued for the next step. Running tools are not interrupted.
- If Claude is idle, no nudge is sent; only the status question is attempted.
- **Hide** dismisses the displayed status.

A status can be unavailable before the first turn has produced a conversation to fork. The button explains this instead of inventing a status. Tests use mocked model responses; actual wording and audio vary by model and host.

## Development

```sh
claude plugin validate . --strict
claude plugin test .
```

GitHub Actions runs both commands on every push and pull request.

## License

MIT
