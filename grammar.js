/**
 * @file Elasticsearch Console (.es) grammar for tree-sitter
 * @author Daryle Foulke <daryle.foulke@outlook.com>
 * @license Apache-2.0
 *
 * The request line (method, path, query params) and comments are parsed
 * structurally. JSON request bodies are ALSO parsed structurally by this
 * grammar (objects, arrays, strings, numbers, booleans, null) and the body
 * nodes are exposed (not hidden) so the extension can highlight them directly.
 *
 * We deliberately do NOT delegate body highlighting to Zed's JSON grammar via
 * injection. Injecting JSON would make the body a separate language scope,
 * which changes editor behavior such as the cmd-/ comment toggle (the injected
 * JSON scope uses `//`). Parsing the body ourselves keeps the whole file in a
 * single "Elasticsearch" scope, so `#` is used for comments everywhere.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

export default grammar({
  name: "elasticsearch",

  // Whitespace and comments may appear anywhere between tokens.
  extras: $ => [
    /\s/,
    $.comment,
  ],

  rules: {
    // A file is a sequence of requests.
    source_file: $ => repeat($.request),

    // A request is a method, a path, optional query params, and an optional
    // JSON body. The body is one-or-more JSON values to support `_bulk`
    // (newline-delimited JSON objects).
    request: $ => seq(
      $.method,
      $.path,
      optional($.query_params),
      optional($.body),
    ),

    // The HTTP verbs supported by the Elasticsearch Console.
    method: _ => choice("GET", "POST", "PUT", "DELETE", "HEAD", "PATCH"),

    // The request path: one or more characters that are not whitespace or '?'.
    path: _ => /[^\s?]+/,

    // Query parameters: a '?' followed by the query string.
    query_params: _ => seq("?", /[^\s]*/),

    // Line comments: '#' or '//' to end of line.
    comment: _ => choice(
      seq("#", /.*/),
      seq("//", /.*/),
    ),

    // ---- Request body ----
    // A JSON recognizer whose nodes are exposed for highlighting. One or more
    // top-level values are allowed so bulk requests (newline-delimited JSON
    // objects) parse as a single body.
    body: $ => repeat1($._value),

    // `_value` stays hidden: it is an alternation wrapper, not something we
    // highlight on its own. Its chosen branch (object/array/string/...) is the
    // visible node.
    _value: $ => choice(
      $.object,
      $.array,
      $.string,
      $.number,
      $.boolean,
      $.null,
    ),

    object: $ => seq(
      "{",
      optional(seq(
        $.pair,
        repeat(seq(",", $.pair)),
      )),
      "}",
    ),

    // An object member. The key and value are exposed as named fields so the
    // extension can highlight keys (@property) differently from string values
    // (@string).
    pair: $ => seq(
      field("key", $.string),
      ":",
      field("value", $._value),
    ),

    array: $ => seq(
      "[",
      optional(seq(
        $._value,
        repeat(seq(",", $._value)),
      )),
      "]",
    ),

    // A string is a single leaf token; we do not expose escape internals yet.
    string: _ => token(seq(
      '"',
      repeat(choice(
        /[^"\\]/,
        /\\./,
      )),
      '"',
    )),

    number: _ => token(/-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/),

    // `true`/`false` collapse to a single `boolean` node.
    boolean: _ => choice("true", "false"),

    null: _ => "null",
  },
});
