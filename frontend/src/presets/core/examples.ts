export const examples = [
  {
    "name": "comprehension.py",
    "subtitle": "list comprehension",
    "code": "nums = [3, 8, 1, 6, 4]\n\nout = []\nfor x in nums:\n  if x % 2 == 0:\n    out.append(x * x)\n\nout = [x * x for x in nums\n       if x % 2 == 0]"
  },
  {
    "name": "slicing.py",
    "subtitle": "nums[start:stop:step]",
    "code": "nums = [10, 20, 30, 40, 50, 60]\n\na = nums[1:4]\nb = nums[-2:]\nc = nums[::-1]"
  },
  {
    "name": "counting.py",
    "subtitle": "Counter and dict.get",
    "code": "from collections import Counter\n\npets = [\"cat\", \"dog\", \"cat\",\n        \"owl\", \"cat\", \"dog\"]\n\ncnt = {}\nfor p in pets:\n  cnt[p] = cnt.get(p, 0) + 1\n\ncnt = Counter(pets)\ntop = cnt.most_common(1)"
  },
  {
    "name": "sorting.py",
    "subtitle": "sorted(key=...)",
    "code": "rows = [(\"ana\", 31),\n        (\"ben\", 25),\n        (\"cy\", 42),\n        (\"di\", 25)]\n\nby_age = sorted(rows,\n  key=lambda r: r[1])\noldest = sorted(rows,\n  key=lambda r: r[1],\n reverse=True)"
  },
  {
    "name": "pairs.py",
    "subtitle": "enumerate and zip",
    "code": "names = [\"ana\", \"ben\", \"cy\"]\nages = [31, 25, 42]\n\nfor i, n in enumerate(names):\n  print(i, n)\n\nfor n, a in zip(names, ages):\n  print(n, a)"
  }
]
