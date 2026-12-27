export const advanced:Record<string,string>={
'cache.py':`from functools import lru_cache, wraps

def observe(fn):
    @wraps(fn)
    def call(n):
        print("call", n)
        return fn(n)
    return call

@observe
@lru_cache(None)
def fib(n):
    return n if n < 2 else fib(n-1) + fib(n-2)

answer = fib(6)
print(answer, fib.__wrapped__.cache_info())`,
'iterators.py':`from contextlib import contextmanager

class Rows:
    def __init__(self):
        self.items = [3, 5, 8]
    def __iter__(self):
        yield from self.items
    @contextmanager
    def snapshot(self):
        yield tuple(self.items)

rows = Rows()
a, b = iter(rows), iter(rows)
with rows.snapshot() as saved:
    rows.items.append(13)
    print(next(a), next(a), next(b), saved)`,
'contracts.py':`from abc import ABC, abstractmethod
from typing import Protocol

class Rule(Protocol):
    def evaluate(self, x: int) -> bool: ...

class Base(ABC):
    @abstractmethod
    def evaluate(self, x): ...

class Positive(Base):
    def evaluate(self, x):
        return x > 0

def accept(rule: Rule, x):
    return rule.evaluate(x)

print(accept(Positive(), 7))`,
'workers.py':`from concurrent.futures import ThreadPoolExecutor
from threading import Lock
from time import sleep

lock = Lock()
done = []
def work(n):
    sleep(n / 100)
    with lock:
        done.append(n)
    return n ** 2

with ThreadPoolExecutor(3) as pool:
    result = list(pool.map(work, [6, 1, 3]))
print(done, result)`,
'tasks.py':`import asyncio

async def fetch(n, gate):
    async with gate:
        await asyncio.sleep(n / 100)
        return n

async def main():
    gate = asyncio.Semaphore(2)
    jobs = [asyncio.create_task(fetch(n, gate))
            for n in [1, 2, 10, 5]]
    jobs[-1].cancel()
    try:
        await asyncio.wait_for(asyncio.gather(
            *jobs, return_exceptions=True), 0.05)
    except asyncio.TimeoutError:
        print("Deadline reached")

asyncio.run(main())`,
'fleet.py':`from fleet.service import inspect_fleet
cars = [{"id": "A", "km": 12}, {"id": "B", "km": 8}]
result = inspect_fleet(cars)
print(result)`
}
export const fleet={'fleet/__init__.py':'','fleet/service.py':`from .repository import total
def inspect_fleet(cars):
    return {"count": len(cars), "km": total(cars)}`,'fleet/repository.py':`def total(cars):
    return sum(c["km"] for c in cars)`}
