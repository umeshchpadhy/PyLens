export const glossary:Record<string,string>=Object.fromEntries(`zip Combines corresponding items until the shortest input ends by default.
enumerate Pairs each item with a running index.
map Applies a function lazily to corresponding items.
filter Keeps items that pass a test.
reduce Combines items into one accumulated result.
sorted Returns a new ordered list and preserves ties.
Counter Counts how often each item occurs.
most_common Returns the most frequent items and their counts.
get Looks up a key with an optional default.
append Adds one item to the end of a list.
extend Adds every item from another iterable.
items Yields a view of dictionary key and value pairs.
keys Returns a view of dictionary keys.
values Returns a view of dictionary values.
range Describes evenly spaced integers up to an excluded stop.
len Counts the items in a collection.
print Writes values to the output stream.
input Reads one line of text.
int Converts a value to an integer.
float Converts a value to a floating point number.
str Returns a text representation.
list Collects items in a mutable sequence.
tuple Collects items in an immutable sequence.
dict Builds a mapping of keys to values.
set Collects unique hashable items.
sum Adds the items together.
min Finds the smallest item.
max Finds the largest item.
all Checks whether every item is truthy.
any Checks whether at least one item is truthy.
abs Gives the distance from zero.
round Rounds a number to a chosen precision.
reversed Iterates backwards.
lambda Defines a small unnamed function.
for Visits each item in turn.
if Runs a branch when its condition is truthy.
in Tests membership or introduces a loop source.
yield Pauses a generator and supplies a value.
iter Creates an iterator over an object.
next Requests the next item from an iterator.
with Enters a context and arranges cleanup on exit.
contextmanager Turns a generator into a context manager.
dataclass Generates methods from annotated fields.
frozen Prevents ordinary reassignment of dataclass fields.
ABC Provides a base for abstract classes.
Protocol Describes the operations a compatible object supplies.
abstractmethod Requires concrete subclasses to implement this method.
wraps Copies metadata from the wrapped function.
lru_cache Reuses saved results for repeated arguments.
cache_info Reports cache hits, misses and size.
compile Compiles a pattern or source for reuse.
match Checks a pattern at the start of text.
fullmatch Checks that the entire string fits the pattern.
group Retrieves part of a successful match.
Path Represents a filesystem location.
replace Substitutes text or replaces a destination path.
open Opens a file stream.
read_text Reads a file as text.
write_text Writes text to a file.
ThreadPoolExecutor Schedules jobs on a pool of threads.
submit Schedules work and returns a future.
Lock Lets one holder enter a critical section at a time.
sleep Delays a thread or suspends an asynchronous task.
Semaphore Limits the number of simultaneous permit holders.
wait_for Sets a timeout for an awaitable.
gather Collects asynchronous results in input order.
create_task Schedules a coroutine on the event loop.
cancel Requests cancellation of a task.
await Waits for an asynchronous result.
async Declares asynchronous code.
return Sends a result back to the caller.
def Defines a function.
raise Signals an exception.
except Handles matching exceptions.
try Starts a block with error handling or cleanup.
id Identifies an object during its lifetime.
isinstance Checks whether a value belongs to a type.
import Loads a module or imports selected names.
slice Describes a start, excluded stop and stride.`.split('\n').map(s=>[s.split(' ')[0],s.slice(s.indexOf(' ')+1)]))
export const tokens=(s:string)=>[...new Set(s.match(/\b\w+\b/g)?.filter(k=>Object.hasOwn(glossary,k))||[])]
