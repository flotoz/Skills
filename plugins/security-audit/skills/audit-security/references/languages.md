# Languages

For each language present, search the sinks with a plain text search, then prove
or reject each hit from its entry point. The traps are what reviewers and
scanners miss most. For a language not listed, ask the same five questions: what
runs a command, builds a query, opens a path or URL, rebuilds objects, and
switches off a check?

## Contents

- JavaScript and TypeScript
- Python
- Go
- Java, Kotlin, Scala
- C# and .NET
- PHP
- Ruby
- Rust
- C and C++
- Mobile: Swift, Kotlin, Dart
- Shell and PowerShell
- SQL and Solidity

## JavaScript and TypeScript

- **Sinks**: `exec(`, `spawn(` with `shell: true`, `eval`, `new Function`,
  `vm.`, `$queryRawUnsafe`, `sequelize.literal`, `knex.raw`, `innerHTML`,
  `res.sendFile`, `path.join(` with input.
- **Traps**: MongoDB filters that accept an object (`{"$ne": null}`); recursive
  merge of JSON into an object (prototype pollution); `parseInt` and `==` in
  checks; TypeScript types, which check nothing at run time; Server Actions and
  route handlers, public even when no page links to them.

## Python

- **Sinks**: `pickle.`, `yaml.load(` without a safe loader, `shell=True`,
  `os.system`, `eval`, `exec`, `render_template_string`, `mark_safe`, `.raw(`,
  `.extra(`, f-strings in `execute(`, `extractall(`.
- **Traps**: `os.path.join(base, "/abs")` and `Path / "/abs"` drop the base;
  `assert` as a check disappears with `-O`; `re.match` without an end anchor;
  Django `ModelForm` or DRF serializer with `fields = "__all__"`; loading an
  untrusted model file (`torch.load`, `joblib.load`) runs code.

## Go

- **Sinks**: `exec.Command("sh", "-c"`, `fmt.Sprintf` in a query,
  `template.HTML(`, `text/template` used for HTML, `filepath.Join(` with input,
  `InsecureSkipVerify`, `http.Get(` with input.
- **Traps**: an ignored `err` that lets a check pass; a handler that writes an
  error and forgets `return`; shared maps without a lock; `math/rand` for
  tokens; `filepath.Join` cleans `..` but does not confine.

## Java, Kotlin, Scala

- **Sinks**: `ObjectInputStream`, `Runtime.exec`, `ProcessBuilder`, string
  concatenation in `createQuery` or `Statement`, `SpelExpressionParser`,
  `XStream`, Jackson default typing, `ScriptEngine`, `new File(` with input.
- **Traps**: XML parsers resolve external entities unless told not to
  (`DocumentBuilderFactory`, `SAXParserFactory`, `XMLInputFactory`); Spring
  Security matchers that differ from the controller's path; exposed Actuator
  endpoints; `@PreAuthorize` ignored on a call inside the same class.

## C# and .NET

- **Sinks**: `FromSqlRaw(`, `ExecuteSqlRaw(`, `SqlCommand` with interpolation,
  `Process.Start`, `BinaryFormatter`, `TypeNameHandling`, `Html.Raw`,
  `Path.Combine(` with input.
- **Traps**: `FromSqlInterpolated($"…")` is parameterized, the same string
  placed in a variable first is not; `Path.Combine` drops the base before an
  absolute path; `[AllowAnonymous]` on a class overrides `[Authorize]` on its
  methods; over-posting into an entity.

## PHP

- **Sinks**: `include`, `require`, `unserialize`, `eval`, `system`,
  `shell_exec`, backticks, `extract(`, `{!! !!}`, `DB::raw`, `whereRaw`,
  `move_uploaded_file`, `file_get_contents(` with input.
- **Traps**: `==` between strings that look like numbers; `in_array` without
  strict mode; `phar://` paths; `$guarded = []`; WordPress `wp_ajax_nopriv_`
  hooks and REST routes whose `permission_callback` returns true; a nonce used
  as if it were an authorization.

## Ruby

- **Sinks**: `Kernel.open(`, `system`, backticks, `send(` and `constantize` with
  input, `Marshal.load`, `YAML.unsafe_load`, `html_safe`, `raw`, `where("…#{`,
  `order(params`.
- **Traps**: before Ruby 4.0, `Kernel.open` runs a command when the text
  starts with `|`; `^` and
  `$` match a line, not the whole text: `\A` and `\z` do; `permit!`;
  `skip_before_action` left on one action.

## Rust

- **Sinks**: `Command::new("sh")`, `format!` in a query, `unsafe`,
  `from_raw_parts`, `get_unchecked`, `.join(` on a path with input.
- **Traps**: `Path::join` drops the base before an absolute path; `as` cuts
  numbers silently and integers wrap in release builds; `unwrap()` on input
  stops the thread or the process; blocking or unbounded work in async code.

## C and C++

- **Sinks**: `strcpy`, `strcat`, `sprintf`, `gets`, `scanf("%s"`, `memcpy` and
  `alloca` with a received length, `printf(` with input, `system`, `popen`.
- **Traps**: a length checked against the packet but not against the
  destination; multiplication or addition that overflows before `malloc`;
  signed and unsigned compared; use after free on an error path; `strncpy`
  without a final zero; iterators kept after the container grows.

## Mobile: Swift, Kotlin, Dart

- Secrets in the app package can be read by anyone: only server checks count.
- Exported Android components, deep links and custom URL schemes: what do they
  do with outside input? `addJavascriptInterface`, WebView file access.
- Tokens in preferences or logs instead of the Keychain or Keystore; certificate
  checks switched off; backups that include private data.

## Shell and PowerShell

- **Sinks**: `eval`, unquoted variables, `bash -c "$x"`, `find -exec sh -c` with
  the name inside the text, `Invoke-Expression`, `source` of a writable file.
- **Traps**: a file name that starts with `-` read as an option; predictable
  names in `/tmp`; `set -e` ignored inside `if` and `&&`; secrets passed as
  arguments, visible to other users of the machine.

## SQL and Solidity

- **SQL**: `EXECUTE` built by concatenation; `SECURITY DEFINER` functions with
  no fixed `search_path`; tables exposed without row-level security.
- **Solidity**: external call before the state change; `tx.origin` for
  authorization; unprotected `initialize`, `delegatecall` or upgrade; a price
  read from one pool in one block; unchecked return of a token transfer.
