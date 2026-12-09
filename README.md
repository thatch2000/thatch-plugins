# Thatch plugins

The marketplace of [Thatch](https://github.com/thatch2000/thatch), the desktop
app for Kubernetes: a catalogue of plugins, reviewed by pull request, and
built into a signed index that Thatch reads
([ADR 0010](https://github.com/thatch2000/thatch/blob/main/docs/adr/0010-plugins-are-found-in-a-marketplace.md)).

Every plugin lives in a repository of its own (`thatch-plugin-<name>` by
convention) and releases its package there; this catalogue only points to
it. A plugin brings an application's meaning into Thatch: its perspective in
the sidebar, pages for its kinds, status rules, relations, and guided
actions ([ADR 0008](https://github.com/thatch2000/thatch/blob/main/docs/adr/0008-a-plugin-brings-an-applications-meaning.md)).

**Status:** the format is being designed; nothing is published yet.

## Layout

```
plugins/<publisher>.<name>.json   one entry per plugin: what it is, the
                                  suggestion Thatch shows where a cluster serves its
                                  activation groups, and each version's package URL,
                                  SHA-256, engines.thatch and permissions
icons/<publisher>.<name>.svg      a plugin's icon, named in its entry ("icon"), held
                                  as text in the index: at most 64 KB, no script,
                                  event handler or link (Thatch 0.4.3 and later)
publishers/<publisher>.json       a publisher: name, GitHub account, and the
                                  ed25519 (minisign) key its packages are signed with
schema/                           JSON schemas of the entries and of a plugin's manifest
```

On every merge to `main`, CI builds `index.json` from all entries, signs
it with the marketplace's key (`index.json.minisig`) and publishes it at
`https://thatch2000.github.io/thatch-plugins/index.json`.

## Adding a plugin or a version

Open a pull request with its entry, or a new version in it. CI downloads
the package, checks its hash and its publisher's signature, validates its
manifest, and lists what changed in its permissions since the last
version. A maintainer reviews and merges.

## Licence

The catalogue is under the Apache License 2.0 (see [LICENSE](LICENSE)).
Each plugin has its own licence, named in its entry. An icon is its
project's: `icons/maltej.gardener.svg` is the Gardener project's logo
(Copyright Contributors to the Gardener project, Apache-2.0), shown to
say what the plugin is for.
