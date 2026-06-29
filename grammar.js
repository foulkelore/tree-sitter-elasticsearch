/**
 * @file Elasticsearch Console (.es) grammar for tree-sitter
 * @author Daryle Foulke <daryle.foulke@outlook.com>
 * @license Apache-2.0
 *
 * The request line (method, path, query params) and comments are parsed
 * structurally. JSON request bodies are recognized just enough to find their
 * boundaries; the body's internal nodes are hidden (underscore-prefixed)
 * because highlighting inside the body is delegated to Zed's JSON grammar via
 * a Tree-sitter injection (see the extension's injections.scm). The parser
 * therefore exposes the body as a single opaque `(body)` node.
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
    // A minimal JSON recognizer used ONLY to find the body's extent.
    // Everything below `body` is hidden (underscore-prefixed) so the syntax
    // tree shows just `(body)`; JSON highlighting comes from injection.

    // One or more JSON values (multiple values handle bulk requests).
    body: $ => repeat1($._value),

    _value: $ => choice(
      $._object,
      $._array,
      $._string,
      $._number,
      $._true,
      $._false,
      $._null,
    ),

    _object: $ => seq(
      "{",
      optional(seq(
        $._pair,
        repeat(seq(",", $._pair)),
      )),
      "}",
    ),

    _pair: $ => seq(
      $._string,
      ":",
      $._value,
    ),

    _array: $ => seq(
      "[",
      optional(seq(
        $._value,
        repeat(seq(",", $._value)),
      )),
      "]",
    ),

    _string: _ => token(seq(
      '"',
      repeat(choice(
        /[^"\\]/,
        /\\./,
      )),
      '"',
    )),

    _number: _ => token(/-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/),

    _true: _ => "true",
    _false: _ => "false",
    _null: _ => "null",
  },
});
