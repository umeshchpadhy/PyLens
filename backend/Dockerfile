FROM python:3.12-slim
RUN pip install --no-cache-dir pytest==8.3.5
COPY tracer.py /runner/tracer.py
WORKDIR /tmp
USER 65534:65534
ENTRYPOINT ["python","-I","-B","/runner/tracer.py"]
