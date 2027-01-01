# Fibrin core history

[Italiano](CHANGELOG.it.md) · [Build and test](README.md#build-on-linux)

The [manifest](src/package.blood) identifies the library version. Host integration notes describe how applications can use the existing core. Host programs and full SDKs are distributed separately. The history starts from the [0.3.6 public baseline](https://github.com/Desarius-Games/Fibrin/tree/v0.3.6-rc.1).

## 0.3.7

- The receiver reserves space for control traffic. A pending acknowledgment can cover duplicate and reordered packets.
