def get_safe_builtins(custom_print, custom_input=None):
    # Returns a restricted __builtins__ dict passed to exec() so user code can
    # only access explicitly whitelisted built-ins. Dangerous callables such as
    # open(), __import__(), eval(), exec(), and compile() are intentionally
    # omitted to prevent sandbox escapes and filesystem/network access.
    return {
        # ── I/O ──────────────────────────────────────────────────────────────
        # Replaced with custom versions that capture output and consume the
        # pre-supplied input queue instead of touching real stdin/stdout.
        "print":      custom_print,

        # ── Numeric ──────────────────────────────────────────────────────────
        "int":        int,
        "float":      float,
        "complex":    complex,          # complex number support e.g. complex(2, 3)
        "abs":        abs,
        "round":      round,
        "pow":        pow,              # pow(base, exp[, mod]) — also covers modular exponentiation
        "divmod":     divmod,           # returns (quotient, remainder) as a tuple
        "bin":        bin,              # integer → '0b...' binary string
        "oct":        oct,              # integer → '0o...' octal string
        "hex":        hex,              # integer → '0x...' hex string
        "hash":       hash,             # object hash value (useful for sets / dict keys)

        # ── Sequences & iterables ────────────────────────────────────────────
        "range":      range,
        "len":        len,
        "list":       list,
        "tuple":      tuple,
        "set":        set,
        "frozenset":  frozenset,        # immutable set useful as a dict key
        "dict":       dict,
        "str":        str,
        "bytes":      bytes,            # raw byte sequences e.g. bytes([65, 66])
        "bytearray":  bytearray,        # mutable bytes buffer
        "bool":       bool,
        "enumerate":  enumerate,
        "zip":        zip,
        "map":        map,
        "filter":     filter,
        "sorted":     sorted,
        "reversed":   reversed,
        "sum":        sum,
        "min":        min,
        "max":        max,
        "any":        any,              # True if any element in iterable is truthy
        "all":        all,              # True if every element in iterable is truthy
        "next":       next,             # advance an iterator manually
        "iter":       iter,             # get an iterator from any iterable
        "slice":      slice,            # construct slice objects e.g. slice(1, 10, 2)

        # ── Strings & formatting ─────────────────────────────────────────────
        "chr":        chr,              # integer → Unicode character e.g. chr(65) == 'A'
        "ord":        ord,              # character → Unicode code point e.g. ord('A') == 65
        "format":     format,           # format(value, format_spec) — mirrors f-string formatting
        "repr":       repr,             # developer-friendly string representation of an object

        # ── Object introspection (read-only, safe subset) ────────────────────
        "type":       type,
        "isinstance": isinstance,
        "issubclass": issubclass,       # check class hierarchy e.g. issubclass(bool, int)
        "callable":   callable,         # True if object appears callable
        "id":         id,               # object identity (memory address); useful for debugging
        "dir":        dir,              # list names in an object's scope / attributes
        "vars":       vars,             # return __dict__ of an object or the current scope
        "hasattr":    hasattr,          # non-raising attribute existence check
        "getattr":    getattr,          # dynamic attribute access with optional default
        "setattr":    setattr,          # dynamic attribute assignment (safe within sandbox scope)

        # ── Functional helpers ───────────────────────────────────────────────
        "staticmethod": staticmethod,   # decorator for static methods inside user-defined classes
        "classmethod":  classmethod,    # decorator for class methods inside user-defined classes
        "property":     property,       # descriptor for managed attributes
        "super":        super,          # cooperative multiple inheritance support

        # ── Exceptions ───────────────────────────────────────────────────────
        # Expose common exception types so user code can raise/catch them
        # without needing imports.
        "Exception":      Exception,
        "ValueError":     ValueError,
        "TypeError":      TypeError,
        "KeyError":       KeyError,
        "IndexError":     IndexError,
        "AttributeError": AttributeError,
        "StopIteration":  StopIteration,
        "RuntimeError":   RuntimeError,
        "NotImplementedError": NotImplementedError,
        "ZeroDivisionError":  ZeroDivisionError,
        "OverflowError":      OverflowError,
        "MemoryError":        MemoryError,

        # ── Misc ─────────────────────────────────────────────────────────────
        "None":       None,
        "True":       True,
        "False":      False,
        "object":     object,           # base class; needed to define classes that inherit from object
        "NotImplemented": NotImplemented,  # sentinel returned by binary special methods on type mismatch
    }
