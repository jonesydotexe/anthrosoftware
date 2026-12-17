"""Small validators for the prototype record formats."""


def require(condition):
    if not condition:
        raise ValueError("invalid field")


def text(x):
    require(isinstance(x, str) and x.strip())
    return x


def integer(x, low=-10**12, high=10**12):
    require(type(x) is int and low <= x <= high)
    return x


def mapping(x, allowed=None):
    require(isinstance(x, dict) and (allowed is None or x.keys() <= set(allowed)))
    return x


def strings(x):
    require(isinstance(x, list))
    return [text(v) for v in x]


def pair(x):
    require(isinstance(x, list) and len(x) == 2)
    return tuple(integer(i) for i in x)
