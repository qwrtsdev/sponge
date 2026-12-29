# Code signing policy

A signature on a file for Windows proves who published it, and that nobody changed it since.

Sponge has applied for free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org). Until it is accepted the files are not signed, and Windows asks before it opens them.

## Who does what

- **Committer and reviewer:** [qwrtsdev](https://github.com/qwrtsdev). Changes by other people are read before they go in.
- **Approver:** [qwrtsdev](https://github.com/qwrtsdev). Every release is approved by hand before it is signed.

## Where the files come from

GitHub builds them from the [public source code](https://github.com/qwrtsdev/sponge), with a [workflow](https://github.com/qwrtsdev/sponge/blob/main/.github/workflows/desktop.yml) that everybody can read. Nothing is built or changed by hand.

## Privacy

What the program sends and what it keeps is on the page about [privacy](../privacy/).
