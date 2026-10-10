"""Implémentation de TEST du contrat `Value`, qui délègue TOUT le calcul de gradient à torch.autograd.

But : prouver que les checks acceptent un moteur correct, sans écrire de backward à la main
(règle de frontière : aucune solution de référence du mécanisme dans le dépôt).
"""
import torch

torch.set_default_dtype(torch.float64)


class TorchValue:
    def __init__(self, data, _children=(), _op=""):
        if isinstance(data, torch.Tensor):
            self.t = data
            self._leaves = set().union(*[c._leaves for c in _children]) if _children else {self}
        else:
            self.t = torch.tensor(float(data), requires_grad=True)
            self._leaves = {self}
        self.grad = 0.0
        self._prev = set(_children)
        self._op = _op

    @property
    def data(self):
        return float(self.t.detach())

    @data.setter
    def data(self, v):
        self.t = torch.tensor(float(v), requires_grad=True)

    @staticmethod
    def _wrap(o):
        return o if isinstance(o, TorchValue) else TorchValue(o)

    def _new(self, t, children, op):
        return TorchValue(t, children, op)

    def __add__(self, o):
        o = self._wrap(o)
        return self._new(self.t + o.t, (self, o), "+")

    def __mul__(self, o):
        o = self._wrap(o)
        return self._new(self.t * o.t, (self, o), "*")

    def __pow__(self, k):
        return self._new(self.t ** k, (self,), f"**{k}")

    def exp(self):
        return self._new(torch.exp(self.t), (self,), "exp")

    def tanh(self):
        return self._new(torch.tanh(self.t), (self,), "tanh")

    def relu(self):
        return self._new(torch.relu(self.t), (self,), "relu")

    __radd__ = __add__
    __rmul__ = __mul__

    def __neg__(self):
        return self * -1

    def __sub__(self, o):
        return self + (-self._wrap(o))

    def __rsub__(self, o):
        return self._wrap(o) + (-self)

    def __truediv__(self, o):
        return self * self._wrap(o) ** -1

    def _backward(self):
        kids = list(self._prev)
        if not kids:
            return
        gs = torch.autograd.grad(self.t, [k.t for k in kids], grad_outputs=torch.tensor(float(self.grad)),
                                 retain_graph=True, allow_unused=True)
        for k, g in zip(kids, gs):
            if g is not None:
                k.grad += float(g)

    def backward(self):
        leaves = list(self._leaves)
        gs = torch.autograd.grad(self.t, [l.t for l in leaves], retain_graph=True, allow_unused=True)
        for l, g in zip(leaves, gs):
            if g is not None:
                l.grad += float(g)


class WrongTanhValue(TorchValue):
    """Bug volontaire : dérivée de tanh calculée avec l'entrée au lieu de la sortie."""

    def _new(self, t, children, op):
        return WrongTanhValue(t, children, op)

    @staticmethod
    def _wrap(o):
        return o if isinstance(o, TorchValue) else WrongTanhValue(o)

    def tanh(self):
        x = self.t
        out = (1 - x.detach() ** 2) * (x - x.detach()) + torch.tanh(x.detach())
        return self._new(out, (self,), "tanh")


class NotImplementedValue(TorchValue):
    def backward(self):
        raise NotImplementedError

    def _new(self, t, children, op):
        return NotImplementedValue(t, children, op)

    @staticmethod
    def _wrap(o):
        return o if isinstance(o, TorchValue) else NotImplementedValue(o)
