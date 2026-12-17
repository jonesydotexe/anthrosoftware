FROM debian:trixie-slim
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    strace python3-minimal x11vnc chromium xfce4 dbus-x11 xvfb xauth xdotool x11-utils wmctrl procps fonts-dejavu-core \
    && useradd -m pilot
COPY frames.py /opt/frames.py
COPY task.html /opt/task.html
COPY xfce-smoke.sh /usr/local/bin/xfce-smoke
USER pilot
ENV HOME=/home/pilot
CMD ["xvfb-run","-a","dbus-run-session","--","sh","/usr/local/bin/xfce-smoke"]
