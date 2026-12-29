# What it takes to build Sponge for Linux. An older system on purpose: what is built here also starts on newer ones.
FROM ubuntu:22.04
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential ca-certificates curl desktop-file-utils file git gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-tools libssl-dev libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev patchelf pkg-config wget xdg-utils xz-utils \
  && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://nodejs.org/dist/v24.18.0/node-v24.18.0-linux-x64.tar.xz | tar xJ -C /usr/local --strip-components=1
ENV RUSTUP_HOME=/opt/rust CARGO_HOME=/opt/cargo PATH=/opt/cargo/bin:$PATH
RUN curl -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal --component clippy --default-toolchain stable && chmod -R a+rwX /opt/rust /opt/cargo
# tools that are AppImages themselves need no FUSE this way
ENV APPIMAGE_EXTRACT_AND_RUN=1 HOME=/tmp
WORKDIR /work
